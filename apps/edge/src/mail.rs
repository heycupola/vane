//! Emails to the owner of a project: what they say, how they look and when they go out.
//!
//! Both workers write what happened to `mails`, and every round sends what is waiting there. An
//! email is a small status page: the sky and the vane say how things are, the ground says why.
//! Its pictures are `mail-*` in packages/ui, because no email client draws SVG or WebP reliably.

use std::fmt::Write;
use std::hash::{DefaultHasher, Hash, Hasher};

use futures_util::future::{Either, select};
use futures_util::pin_mut;
use serde::{Deserialize, Serialize};
use worker::{
    AbortController, D1Database, Delay, Env, Fetch, Headers, Method, Request, RequestInit, Result,
    Url, console_error,
};

use crate::check::{Checked, RETRY_AFTER, TIMEOUT, USER_AGENT};
use crate::model::{Home, Receiver, Status};
use crate::page::{date, date_time, duration, escape};
use crate::store;

/// Service emails about one project in an hour. A service that keeps falling over is one story.
pub const HOURLY: i64 = 10;
/// Services named in one email.
const NAMED: usize = 20;
const RESEND: &str = "https://api.resend.com/emails/batch";

/// What an email is about. The website writes some of these: keep in step with `Mail` in
/// apps/web/lib/mail.ts.
#[derive(Debug, Deserialize, Serialize)]
#[serde(tag = "kind", rename_all = "lowercase")]
pub enum Mail {
    /// Someone signed up.
    Welcome,
    /// They have the plan.
    Live,
    /// A payment failed. The pages stay online `until` then.
    Overdue { until: i64 },
    /// The plan was cancelled or ran out.
    Ended { until: i64 },
    /// It is a day until the pages go offline.
    Reminder { until: i64 },
    /// They went offline.
    Offline,
    /// Fewer domains are paid for than are connected.
    Unpaid { domains: Vec<String> },
    /// A domain was added a day ago and nobody has finished connecting it.
    Domain {
        domain: String,
        project_id: String,
        slug: String,
    },
    /// Services went down or came back.
    Services {
        project: String,
        slug: String,
        url: String,
        at: i64,
        changes: Vec<Change>,
        /// Whether this is the last one for an hour. The database says so when it takes it.
        #[serde(default)]
        last: bool,
    },
    /// A project's webhook did not take an alert. Only its host: the rest is a key.
    Webhook {
        project: String,
        slug: String,
        host: String,
    },
}

#[derive(Debug, Deserialize, Serialize)]
pub struct Change {
    pub name: String,
    pub status: Status,
    /// Since when it had been in trouble, for one that is up again.
    pub since: Option<i64>,
}

/// A row of `mails` that is due.
#[derive(Deserialize)]
pub struct Due {
    pub id: String,
    pub user_id: String,
    pub email: String,
    pub mail: String,
}

/// Where emails come from and where their links go. A copy without `MAIL_FROM` or the secret
/// `RESEND_API_KEY` sends none.
pub struct Post {
    key: String,
    from: String,
    reply_to: Option<String>,
    links: Links,
}

struct Links {
    /// Where status pages and pictures are.
    root: String,
    /// The website, without a slash at the end.
    site: String,
}

/// An email as Resend takes it.
#[derive(Serialize)]
struct Parcel {
    from: String,
    to: [String; 1],
    #[serde(skip_serializing_if = "Option::is_none")]
    reply_to: Option<String>,
    subject: String,
    html: String,
    text: String,
}

/// What Resend says about a batch it took. The ones listed here it did not.
#[derive(Deserialize)]
struct Receipt {
    #[serde(default)]
    errors: Vec<Refusal>,
}

#[derive(Deserialize)]
struct Refusal {
    index: usize,
    message: String,
}

/// What Resend says when it takes none.
#[derive(Deserialize)]
struct Problem {
    name: String,
}

impl Post {
    pub fn new(env: &Env) -> Option<Self> {
        let var = |name| env.var(name).ok().map(|value| value.to_string());
        Some(Post {
            key: env.secret("RESEND_API_KEY").ok()?.to_string(),
            from: var("MAIL_FROM")?,
            reply_to: var("MAIL_REPLY_TO"),
            links: Links {
                root: var("ROOT_DOMAIN")?,
                site: var("SITE_URL")?,
            },
        })
    }

    /// Sends what is waiting, in one request: a round can only make so many, and checks need them.
    /// What cannot be sent now is tried again, less and less often, for a day.
    pub async fn deliver(&self, db: &D1Database, now: i64) -> Result<()> {
        let mut due = Vec::new();
        let mut parcels = Vec::new();
        for one in store::due_mails(db, now).await? {
            match self.parcel(db, &one).await {
                Ok(parcel) => {
                    parcels.push(parcel);
                    due.push(one);
                }
                Err(error) => console_error!("could not write mail {}: {error}", one.id),
            }
        }
        if due.is_empty() {
            return Ok(());
        }
        let refusals = match self
            .send(&parcels, &batch_key(&self.links.root, &due, now))
            .await
        {
            Ok(refusals) => refusals,
            Err(error) => {
                console_error!("could not send {} mails: {error}", due.len());
                return Ok(());
            }
        };
        for refusal in &refusals {
            if let Some(one) = due.get(refusal.index) {
                // Never the address of whoever it is for.
                let message = refusal.message.replace(&one.email, "the address");
                console_error!("could not send mail {}: {message}", one.id);
            }
        }
        store::mails_sent(db, &sent(&due, &refusals), now).await
    }

    async fn parcel(&self, db: &D1Database, due: &Due) -> Result<Parcel> {
        let mail: Mail = serde_json::from_str(&due.mail)?;
        let homes = match mail {
            Mail::Live => store::homes(db, &due.user_id).await?,
            _ => Vec::new(),
        };
        let letter = letter(&mail, &homes, &self.links);
        Ok(Parcel {
            from: format!("Vane <{}>", self.from),
            to: [due.email.clone()],
            reply_to: self.reply_to.clone(),
            html: html(&letter, &self.links.root),
            text: text(&letter),
            subject: letter.subject,
        })
    }

    /// Returns those that Resend refused. Tries twice, unless the first answer says that asking
    /// again will not help. `key` keeps the second try from sending anything twice.
    async fn send(&self, parcels: &[Parcel], key: &str) -> Result<Vec<Refusal>> {
        let body = serde_json::to_string(parcels)?;
        let mut last = false;
        loop {
            let problem = match answer(self.request(&body, key)?).await {
                Some(Ok((200..300, text))) => {
                    // They are on their way, whatever this says.
                    return Ok(serde_json::from_str::<Receipt>(&text)
                        .map(|receipt| receipt.errors)
                        .unwrap_or_default());
                }
                Some(Ok((code, text))) => {
                    // Its name only: the message can have an address in it.
                    let name = serde_json::from_str::<Problem>(&text)
                        .map(|problem| problem.name)
                        .unwrap_or_default();
                    last |= code < 500 && code != 429;
                    format!("Resend answered {code} {name}")
                }
                Some(Err(error)) => format!("Resend did not answer: {error}"),
                None => "Resend took too long".to_owned(),
            };
            if last {
                return Err(problem.into());
            }
            last = true;
            Delay::from(RETRY_AFTER).await;
        }
    }

    fn request(&self, body: &str, key: &str) -> Result<Request> {
        let headers = Headers::new();
        headers.set("authorization", &format!("Bearer {}", self.key))?;
        headers.set("content-type", "application/json")?;
        headers.set("idempotency-key", key)?;
        headers.set("user-agent", USER_AGENT)?;
        // One bad address should not hold up the rest.
        headers.set("x-batch-validation", "permissive")?;
        let mut init = RequestInit::new();
        init.with_method(Method::Post)
            .with_headers(headers)
            .with_body(Some(body.into()));
        Request::new_with_init(RESEND, &init)
    }
}

/// The status and the text a request is answered with, or `None` when that takes too long.
async fn answer(request: Request) -> Option<Result<(u16, String)>> {
    let controller = AbortController::default();
    let signal = controller.signal();
    let fetch = Fetch::Request(request);
    let response = async {
        let mut response = fetch.send_with_signal(&signal).await?;
        Ok((response.status_code(), response.text().await?))
    };
    let timeout = Delay::from(TIMEOUT);
    pin_mut!(response, timeout);
    match select(response, timeout).await {
        Either::Left((response, _)) => Some(response),
        Either::Right(_) => {
            controller.abort();
            None
        }
    }
}

/// The same for the same emails in the same round, and for nothing else.
fn batch_key(root: &str, due: &[Due], now: i64) -> String {
    let mut hasher = DefaultHasher::new();
    root.hash(&mut hasher);
    for one in due {
        one.id.hash(&mut hasher);
    }
    format!("vane-{now}-{:016x}", hasher.finish())
}

/// The ids of those that were not refused.
fn sent<'a>(due: &'a [Due], refusals: &[Refusal]) -> Vec<&'a str> {
    due.iter()
        .enumerate()
        .filter(|(index, _)| refusals.iter().all(|refusal| refusal.index != *index))
        .map(|(_, one)| one.id.as_str())
        .collect()
}

/// The news of a round for each project whose owner wants it by email. What they set by hand
/// they know already.
pub fn services(
    news: &[Checked],
    receivers: &[Receiver],
    since: &[(String, i64)],
    root: &str,
    now: i64,
) -> Vec<(String, Mail)> {
    receivers
        .iter()
        .filter(|receiver| receiver.alert_email == 1)
        .filter_map(|receiver| {
            let changes: Vec<Change> = news
                .iter()
                .filter(|one| one.check.project_id == receiver.id && one.check.manual.is_none())
                .map(|one| Change {
                    name: one.check.name.clone(),
                    status: one.status,
                    since: since
                        .iter()
                        .find(|(service, _)| *service == one.check.id)
                        .map(|(_, at)| *at),
                })
                .collect();
            (!changes.is_empty()).then(|| {
                let mail = Mail::Services {
                    project: receiver.name.clone(),
                    slug: receiver.slug.clone(),
                    url: receiver.target().url(root),
                    at: now,
                    changes,
                    last: false,
                };
                (receiver.id.clone(), mail)
            })
        })
        .collect()
}

/// For each project whose webhook did not take an alert.
pub fn webhooks(refused: &[&Receiver]) -> Vec<(String, Mail)> {
    refused
        .iter()
        .filter_map(|receiver| {
            let url = Url::parse(receiver.alert_url.as_deref()?).ok()?;
            let mail = Mail::Webhook {
                project: receiver.name.clone(),
                slug: receiver.slug.clone(),
                host: url.host_str()?.to_owned(),
            };
            Some((receiver.id.clone(), mail))
        })
        .collect()
}

/// An email before it is drawn. Nothing in it is escaped yet.
struct Letter {
    subject: String,
    sky: Status,
    /// Whose sky it is, and when: a project, or nothing for Vane itself.
    project: Option<(String, Option<i64>)>,
    headline: String,
    text: Vec<String>,
    rows: Vec<Row>,
    button: (&'static str, String),
    /// Where to turn emails like this one off, if that can be done.
    off: Option<String>,
}

struct Row {
    name: String,
    value: String,
    /// Colours the value.
    status: Option<Status>,
}

fn row(name: &str, value: impl Into<String>) -> Row {
    Row {
        name: name.to_owned(),
        value: value.into(),
        status: None,
    }
}

fn letter(mail: &Mail, homes: &[Home], links: &Links) -> Letter {
    let dashboard = format!("{}/dashboard", links.site);
    let settings = |slug: &str| format!("{dashboard}/{slug}/settings");
    // About the account, unless it says otherwise.
    let account = |sky, headline: &str, text: Vec<String>, button| Letter {
        subject: headline.to_owned(),
        sky,
        project: None,
        headline: headline.to_owned(),
        text,
        rows: Vec::new(),
        button,
        off: None,
    };
    let stay = |until: &i64| format!("Your status pages stay online until {}.", date_time(*until));

    match mail {
        Mail::Welcome => Letter {
            subject: "Your Vane account is ready".into(),
            ..account(
                Status::Up,
                "Your account is ready",
                vec![
                    "Create a status page and add the URLs of your services. Vane checks each one \
                     every minute, and emails you when one goes down and when it is back."
                        .into(),
                ],
                ("Create a status page", format!("{}/new", links.site)),
            )
        },
        Mail::Live if homes.is_empty() => account(
            Status::Up,
            "Your plan is active",
            vec!["Your status page goes online as soon as you create it.".into()],
            ("Create a status page", format!("{}/new", links.site)),
        ),
        Mail::Live => Letter {
            rows: homes
                .iter()
                .map(|home| {
                    let url = home.target().url(&links.root);
                    row(&home.name, url.replacen("https://", "", 1))
                })
                .collect(),
            ..account(
                Status::Up,
                "Your status pages are online",
                vec!["Anyone with the address can open them now.".into()],
                ("Open dashboard", dashboard.clone()),
            )
        },
        Mail::Overdue { until } => account(
            Status::Degraded,
            "Your payment did not go through",
            vec![
                stay(until),
                "To keep them online, open Billing in the dashboard and check your card.".into(),
            ],
            ("Open dashboard", dashboard.clone()),
        ),
        Mail::Ended { until } => account(
            Status::Degraded,
            "Your plan has ended",
            vec![
                stay(until),
                "After that they go offline and checks stop. Your projects and settings are kept."
                    .into(),
            ],
            ("Stay live", dashboard.clone()),
        ),
        Mail::Reminder { until } => Letter {
            subject: format!(
                "Your status pages go offline on {}",
                date(until.div_euclid(86_400))
            ),
            ..account(
                Status::Degraded,
                "Your status pages go offline soon",
                vec![
                    stay(until),
                    "The plan keeps them online after that. Your projects and settings are kept \
                     either way."
                        .into(),
                ],
                ("Stay live", dashboard.clone()),
            )
        },
        Mail::Offline => account(
            Status::Down,
            "Your status pages are offline",
            vec![
                "Visitors cannot open them, and Vane has stopped checking your services.".into(),
                "Your projects and settings are kept. With the plan, everything comes back within \
                 a minute."
                    .into(),
            ],
            ("Go live", dashboard.clone()),
        ),
        Mail::Unpaid { domains } => {
            let one = domains.len() == 1;
            Letter {
                rows: domains
                    .iter()
                    .map(|domain| Row {
                        status: Some(Status::Down),
                        ..row(domain, "Offline")
                    })
                    .collect(),
                ..account(
                    Status::Degraded,
                    if one {
                        "A domain is no longer paid for"
                    } else {
                        "Some domains are no longer paid for"
                    },
                    vec![format!(
                        "{} stopped showing your status page. Pay for {} again or remove {} in \
                         the settings of the project.",
                        if one { "It has" } else { "They have" },
                        if one { "it" } else { "them" },
                        if one { "it" } else { "them" },
                    )],
                    ("Open dashboard", dashboard.clone()),
                )
            }
        }
        Mail::Domain {
            domain,
            project_id,
            slug,
        } => Letter {
            subject: format!("{domain} is not connected yet"),
            rows: vec![
                row("Type", "CNAME"),
                row("Name", domain),
                row("Target", format!("{project_id}.{}", links.root)),
            ],
            ..account(
                Status::Unknown,
                "Your domain is not connected yet",
                vec![
                    "Add this record to your DNS, then press Check domain in the settings. On \
                     Cloudflare, set it to DNS only."
                        .into(),
                ],
                ("Open settings", settings(slug)),
            )
        },
        Mail::Services {
            project,
            slug,
            url,
            at,
            changes,
            last,
        } => {
            let headline = headline(changes);
            let mut rows: Vec<Row> = changes
                .iter()
                .take(NAMED)
                .map(|change| Row {
                    status: Some(change.status),
                    ..row(&change.name, reading(change, *at))
                })
                .collect();
            if changes.len() > NAMED {
                rows.push(row(&format!("{} more", changes.len() - NAMED), ""));
            }
            // One service has said it all in the headline, but for what follows from it.
            let mut text = Vec::new();
            if let [change] = changes.as_slice() {
                rows.clear();
                text.push(match (change.status, change.since) {
                    (Status::Up, Some(since)) => {
                        format!("It was down for {}.", duration(at - since))
                    }
                    (Status::Up, None) => "It answers again.".into(),
                    _ => "Two checks in a row failed. You get an email when it is back.".into(),
                });
            }
            if *last {
                text.push(format!(
                    "That is {HOURLY} emails about {project} within an hour, so the next ones \
                     wait. The status page stays up to date."
                ));
            }
            Letter {
                subject: format!("{project}: {headline}"),
                sky: worst(changes),
                project: Some((project.clone(), Some(*at))),
                headline,
                text,
                rows,
                button: ("Open status page", url.clone()),
                off: Some(settings(slug)),
            }
        }
        Mail::Webhook {
            project,
            slug,
            host,
        } => Letter {
            subject: format!("{project}: your webhook did not take an alert"),
            project: Some((project.clone(), None)),
            ..account(
                Status::Degraded,
                "Your webhook did not take an alert",
                vec![format!(
                    "A service in {project} changed status, and {host} refused the message or did \
                     not answer. If the webhook was deleted, add a new one in the settings."
                )],
                ("Open settings", settings(slug)),
            )
        },
    }
}

fn worst(changes: &[Change]) -> Status {
    for status in [Status::Down, Status::Degraded] {
        if changes.iter().any(|change| change.status == status) {
            return status;
        }
    }
    Status::Up
}

fn headline(changes: &[Change]) -> String {
    let all = |status| changes.iter().all(|change| change.status == status);
    let (one, many) = if all(Status::Up) {
        ("is up again", "are up again")
    } else if all(Status::Down) {
        ("is down", "are down")
    } else if all(Status::Degraded) {
        ("is degraded", "are degraded")
    } else {
        ("changed", "changed")
    };
    match changes {
        [change] => format!("{} {one}", change.name),
        _ => format!("{} services {many}", changes.len()),
    }
}

fn reading(change: &Change, at: i64) -> String {
    match (change.status, change.since) {
        (Status::Up, Some(since)) => format!("Up after {}", duration(at - since)),
        (Status::Up, None) => "Up".into(),
        (status, _) => status.label().into(),
    }
}

/// Email clients read little CSS, and Outlook no more than this: tables, and styles on the
/// elements themselves. The sheet in the head is for those that can do dark mode and phones.
const STYLES: &str = "\
@media (max-width:480px){\
.pad{padding-left:20px!important;padding-right:20px!important}\
h1{font-size:30px!important}\
}\
@media (prefers-color-scheme:dark){\
.ground{background-color:#080c14!important}\
.ink{color:#e9eef6!important}\
.soft,.soft a{color:#8c97a9!important}\
.line{border-color:#1d2533!important}\
.up{color:#6aa8ff!important}\
.degraded{color:#f0b548!important}\
.down{color:#ff6b4f!important}\
.button{background-color:#e9eef6!important}\
.button a{color:#080c14!important}\
}";
const SANS: &str = "font-family:'Host Grotesk','Helvetica Neue',Helvetica,Arial,sans-serif";
const MONO: &str = "font-family:'Azeret Mono',ui-monospace,Menlo,Consolas,monospace";

/// Gmail on phones repaints text and plain grounds in the dark, but no pictures, and does not read
/// the dark colours above. So no text lies on a picture: it would go dark on dark.
fn html(letter: &Letter, root: &str) -> String {
    let picture = match letter.sky {
        Status::Up => "clear",
        Status::Degraded => "haze",
        Status::Down => "storm",
        Status::Unknown => "overcast",
    };
    let scheme = if root.starts_with("localhost") {
        "http"
    } else {
        "https"
    };
    let files = format!("{scheme}://{root}/_vane");
    let headline = escape(&letter.headline);
    let size = match letter.headline.chars().count() {
        0..=36 => 38,
        _ => 30,
    };
    let (name, at) = match &letter.project {
        None => ("Vane", None),
        Some((name, at)) => (name.as_str(), *at),
    };
    let mut bar = format!(
        "<td class=\"ink\" style=\"font-size:18px;line-height:24px;font-weight:500;\
         color:#0a1120\">{}</td>",
        escape(name)
    );
    if let Some(at) = at {
        let _ = write!(
            bar,
            "<td class=\"soft\" align=\"right\" style=\"{MONO};font-size:12px;line-height:24px;\
             white-space:nowrap;padding-left:16px;color:#566072\">{}</td>",
            date_time(at)
        );
    }
    // What a list of emails shows after the subject.
    let glance = match (letter.text.first(), letter.rows.first()) {
        (Some(line), _) => escape(line),
        (None, Some(row)) => escape(&format!("{}: {}", row.name, row.value)),
        (None, None) => String::new(),
    };

    let mut out = format!(
        "<!DOCTYPE html><html lang=\"en\"><head><meta charset=\"utf-8\">\
         <meta name=\"viewport\" content=\"width=device-width\">\
         <meta name=\"color-scheme\" content=\"light dark\">\
         <meta name=\"supported-color-schemes\" content=\"light dark\">\
         <title>{subject}</title>\
         <!--[if mso]><style>*{{font-family:Arial,sans-serif!important}}</style><![endif]-->\
         <!--[if !mso]><!--><style>\
         @font-face{{font-family:'Host Grotesk';font-weight:300 800;\
         src:url({files}/host-grotesk.woff2) format('woff2')}}\
         @font-face{{font-family:'Azeret Mono';font-weight:400 500;\
         src:url({files}/azeret-mono.woff2) format('woff2')}}</style><!--<![endif]-->\
         <style>{STYLES}</style></head>\
         <body class=\"ground\" style=\"margin:0;padding:0;background-color:#f3f5f8\">\
         <div style=\"display:none;max-height:0;overflow:hidden\">{glance}</div>\
         <table role=\"presentation\" class=\"ground\" width=\"100%\" cellpadding=\"0\" \
         cellspacing=\"0\" border=\"0\" style=\"background-color:#f3f5f8;{SANS}\">\
         <tr><td align=\"center\">\
         <table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" \
         border=\"0\" style=\"max-width:600px\">\
         <tr><td class=\"pad\" style=\"padding:20px 32px\">\
         <table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" \
         border=\"0\"><tr>{bar}</tr></table></td></tr>\
         <tr><td><img src=\"{files}/mail-{picture}.jpg\" width=\"600\" height=\"320\" alt=\"\" \
         style=\"display:block;border:0;width:100%;height:auto\"></td></tr>\
         <tr><td class=\"pad\" style=\"padding:32px 32px 0\">\
         <h1 class=\"ink\" style=\"margin:0 0 20px;font-size:{size}px;line-height:1.1;\
         font-weight:400;letter-spacing:-0.04em;overflow-wrap:break-word;\
         color:#0a1120\">{headline}</h1>",
        subject = escape(&letter.subject),
    );
    for line in &letter.text {
        let _ = write!(
            out,
            "<p class=\"ink\" style=\"margin:0 0 16px;font-size:16px;line-height:1.5;\
             color:#0a1120\">{}</p>",
            escape(line)
        );
    }
    if !letter.rows.is_empty() {
        let _ = write!(
            out,
            "<table role=\"presentation\" class=\"line\" width=\"100%\" cellpadding=\"0\" \
             cellspacing=\"0\" border=\"0\" style=\"margin:{}px 0 16px;\
             border-top:1px solid #d5dae2\">",
            if letter.text.is_empty() { 0 } else { 24 }
        );
        for Row {
            name,
            value,
            status,
        } in &letter.rows
        {
            let (class, colour) = match status {
                Some(Status::Up) => ("up", "#1a5bcc"),
                // Darker than the token, which is too light for text this small.
                Some(Status::Degraded) => ("degraded", "#8f5a00"),
                Some(Status::Down) => ("down", "#d02f18"),
                _ => ("ink", "#0a1120"),
            };
            let _ = write!(
                out,
                "<tr><td class=\"ink line\" style=\"padding:14px 16px 14px 0;\
                 border-bottom:1px solid #d5dae2;font-size:16px;line-height:1.4;\
                 font-weight:500;overflow-wrap:break-word;color:#0a1120\">{}</td>\
                 <td class=\"{class} line\" align=\"right\" style=\"padding:14px 0;\
                 border-bottom:1px solid #d5dae2;{MONO};font-size:12px;line-height:1.5;\
                 word-break:break-all;color:{colour}\">{}</td></tr>",
                escape(name),
                escape(value),
            );
        }
        out.push_str("</table>");
    }
    let (label, url) = &letter.button;
    let _ = write!(
        out,
        "<table role=\"presentation\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\" \
         style=\"margin:24px 0 0\"><tr><td class=\"button\" bgcolor=\"#0a1120\" \
         style=\"border-radius:2px\"><a href=\"{}\" style=\"display:inline-block;\
         padding:13px 20px;font-size:15px;line-height:20px;font-weight:500;color:#f3f5f8;\
         text-decoration:none\">{label}</a></td></tr></table></td></tr>\
         <tr><td class=\"pad soft\" style=\"padding:56px 32px 40px;font-size:13px;\
         line-height:1.6;color:#566072\">Questions? Reply to this email.",
        escape(url)
    );
    if let Some(off) = &letter.off {
        let _ = write!(
            out,
            " To stop these, <a href=\"{}\" style=\"color:#566072;text-decoration:underline\">\
             turn off email alerts</a>.",
            escape(off)
        );
    }
    out.push_str(
        "<br>Vane by <a href=\"https://cupo.la\" style=\"color:#566072;\
         text-decoration:underline\">Cupola</a></td></tr></table></td></tr></table></body></html>",
    );
    out
}

/// The same without the looks, for whoever reads email as text.
fn text(letter: &Letter) -> String {
    let mut out = format!("{}\n", letter.headline);
    if let Some((name, Some(at))) = &letter.project {
        let _ = writeln!(out, "{name}, {}", date_time(*at));
    }
    for line in &letter.text {
        let _ = write!(out, "\n{line}\n");
    }
    if !letter.rows.is_empty() {
        out.push('\n');
    }
    for Row { name, value, .. } in &letter.rows {
        match value.as_str() {
            "" => _ = writeln!(out, "{name}"),
            _ => _ = writeln!(out, "{name}: {value}"),
        }
    }
    let _ = write!(
        out,
        "\n{}: {}\n\nQuestions? Reply to this email.\n",
        letter.button.0, letter.button.1
    );
    if let Some(off) = &letter.off {
        let _ = writeln!(out, "Turn off email alerts: {off}");
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    const NOW: i64 = 1_798_464_000;

    fn links() -> Links {
        Links {
            root: "vane.dev".into(),
            site: "https://vane.dev".into(),
        }
    }

    fn change(name: &str, status: Status, since: Option<i64>) -> Change {
        Change {
            name: name.into(),
            status,
            since,
        }
    }

    fn services(changes: Vec<Change>, last: bool) -> Mail {
        Mail::Services {
            project: "Fono".into(),
            slug: "fono".into(),
            url: "https://status.fono.so".into(),
            at: NOW,
            changes,
            last,
        }
    }

    fn every() -> Vec<(&'static str, Mail)> {
        vec![
            ("welcome", Mail::Welcome),
            ("live", Mail::Live),
            (
                "overdue",
                Mail::Overdue {
                    until: NOW + 604_800,
                },
            ),
            (
                "ended",
                Mail::Ended {
                    until: NOW + 604_800,
                },
            ),
            (
                "reminder",
                Mail::Reminder {
                    until: NOW + 86_400,
                },
            ),
            ("offline", Mail::Offline),
            (
                "unpaid",
                Mail::Unpaid {
                    domains: vec!["status.fono.so".into()],
                },
            ),
            (
                "domain",
                Mail::Domain {
                    domain: "status.fono.so".into(),
                    project_id: "3f6c1a52-8d0e-4c1b-9f57-2b7e6d4a9c10".into(),
                    slug: "fono".into(),
                },
            ),
            (
                "down",
                services(vec![change("Calls", Status::Down, None)], false),
            ),
            (
                "up",
                services(vec![change("Calls", Status::Up, Some(NOW - 720))], false),
            ),
            (
                "several",
                services(
                    vec![
                        change("Calls", Status::Down, None),
                        change("Line pages & <links>", Status::Down, None),
                        change("Website", Status::Up, Some(NOW - 3_900)),
                    ],
                    true,
                ),
            ),
            (
                "webhook",
                Mail::Webhook {
                    project: "Fono".into(),
                    slug: "fono".into(),
                    host: "hooks.slack.com".into(),
                },
            ),
        ]
    }

    fn homes() -> Vec<Home> {
        [
            ("Fono", "fono", Some("status.fono.so")),
            ("Relic", "relic", None),
        ]
        .map(|(name, slug, domain)| Home {
            name: name.into(),
            slug: slug.into(),
            domain: domain.map(Into::into),
        })
        .into()
    }

    fn drawn(mail: &Mail) -> (String, String, String) {
        let letter = letter(mail, &homes(), &links());
        (
            letter.subject.clone(),
            html(&letter, "vane.dev"),
            text(&letter),
        )
    }

    /// `MAILS=<directory> cargo test every_mail` writes them all there, to look at.
    #[test]
    fn every_mail_is_whole_and_reads_as_text_too() {
        for (name, mail) in every() {
            let json = serde_json::to_string(&mail).unwrap();
            let (subject, html, text) = drawn(&serde_json::from_str(&json).unwrap());
            assert!(!subject.is_empty() && !subject.contains('\n'), "{name}");
            assert!(html.contains("https://vane.dev/_vane/mail-"), "{name}");
            assert!(html.len() < 100_000, "Gmail cuts {name} short");
            // Text on a picture cannot be read once Gmail has repainted it for the dark.
            assert!(!html.contains("background="), "{name}");
            assert_eq!(html.matches("url(").count(), 2, "only the fonts: {name}");
            assert!(text.contains("https://"), "{name}");
            assert!(!text.contains('<') || name == "several", "{name}");
            if let Ok(directory) = std::env::var("MAILS") {
                // Fono is real and its outages here are not. Only these copies say so.
                let html = html.replacen(
                    "<table",
                    "<p align=\"center\" style=\"margin:0;padding:8px;color:#808b9d\">Sample data</p><table",
                    1,
                );
                std::fs::write(format!("{directory}/{name}.html"), html).unwrap();
                std::fs::write(
                    format!("{directory}/{name}.txt"),
                    format!("Sample data\n\n{subject}\n\n{text}"),
                )
                .unwrap();
            }
        }
    }

    #[test]
    fn the_subject_says_what_happened() {
        let subject = |changes| drawn(&services(changes, false)).0;
        let calls = |status| change("Calls", status, None);
        assert_eq!(subject(vec![calls(Status::Down)]), "Fono: Calls is down");
        assert_eq!(subject(vec![calls(Status::Up)]), "Fono: Calls is up again");
        assert_eq!(
            subject(vec![calls(Status::Down), calls(Status::Down)]),
            "Fono: 2 services are down"
        );
        assert_eq!(
            subject(vec![calls(Status::Down), calls(Status::Up)]),
            "Fono: 2 services changed"
        );
    }

    #[test]
    fn names_are_escaped_and_long_lists_cut() {
        let many = (0..30).map(|_| change("<b>", Status::Down, None)).collect();
        let (_, html, _) = drawn(&services(many, false));
        assert!(!html.contains("<b>"));
        assert_eq!(html.matches("&lt;b&gt;</td>").count(), NAMED);
        assert!(html.contains("10 more"));
    }

    #[test]
    fn a_recovery_says_how_long_it_took() {
        let up = change("Calls", Status::Up, Some(NOW - 720));
        assert!(
            drawn(&services(vec![up], false))
                .2
                .contains("It was down for 12 min.")
        );
    }

    fn due(id: &str) -> Due {
        Due {
            id: id.into(),
            user_id: "u".into(),
            email: "can@cupola.example".into(),
            mail: r#"{"kind":"welcome"}"#.into(),
        }
    }

    #[test]
    fn only_what_resend_took_counts_as_sent() {
        let waiting = [due("a"), due("b"), due("c")];
        let receipt: Receipt = serde_json::from_str(
            r#"{"data":[{"id":"1"},{"id":"2"}],"errors":[{"index":1,"message":"Invalid `to`"}]}"#,
        )
        .unwrap();
        assert_eq!(sent(&waiting, &receipt.errors), ["a", "c"]);
        let receipt: Receipt = serde_json::from_str(r#"{"data":[{"id":"1"}]}"#).unwrap();
        assert_eq!(sent(&waiting, &receipt.errors), ["a", "b", "c"]);
    }

    #[test]
    fn a_batch_is_known_by_its_mails_and_its_round() {
        let key = batch_key("vane.dev", &[due("a"), due("b")], NOW);
        assert_eq!(key, batch_key("vane.dev", &[due("a"), due("b")], NOW));
        assert_ne!(key, batch_key("vane.dev", &[due("a")], NOW));
        assert_ne!(key, batch_key("vane.dev", &[due("a"), due("b")], NOW + 60));
        assert_ne!(key, batch_key("dev.vane.dev", &[due("a"), due("b")], NOW));
    }
}
