//! Tells a project's owner, at the webhook they gave, that a service changed status.

use futures_util::{StreamExt, stream};
use serde_json::{Value, json};
use worker::{
    D1Database, Delay, Headers, Method, Request, RequestInit, RequestRedirect, Result, Url,
    console_warn,
};

use crate::check::{CONCURRENCY, Checked, RETRY_AFTER, status_code};
use crate::host::Target;
use crate::model::Status;
use crate::store;

/// Discord refuses a message over 2,000 characters. This many of our longest names fit.
const NAMED: usize = 20;

/// Whether a result is news. The first check of a service that is up is not.
pub fn is_news(before: Status, after: Status) -> bool {
    before != after && (before, after) != (Status::Unknown, Status::Up)
}

/// One message to each project that has a webhook and had news in this round.
pub async fn send(db: &D1Database, news: &[Checked], root: &str) -> Result<()> {
    if news.is_empty() {
        return Ok(());
    }
    let mut projects: Vec<&str> = news
        .iter()
        .map(|one| one.check.project_id.as_str())
        .collect();
    projects.sort_unstable();
    projects.dedup();
    let receivers = store::receivers(db, &projects).await?;
    stream::iter(receivers)
        .for_each_concurrent(CONCURRENCY, |receiver| async move {
            let changes: Vec<(&str, Status)> = news
                .iter()
                .filter(|one| one.check.project_id == receiver.id)
                .map(|one| (one.check.name.as_str(), one.status))
                .collect();
            let target = match receiver.domain {
                Some(domain) => Target::Domain(domain),
                None => Target::Slug(receiver.slug),
            };
            let body = body(
                &receiver.alert_url,
                &receiver.name,
                &target.url(root),
                &changes,
            );
            if !post(&receiver.alert_url, &body).await {
                // Never the address: whoever has it can post to that channel.
                console_warn!("could not alert project {}", receiver.id);
            }
        })
        .await;
    Ok(())
}

/// Tries twice, unless the first answer says that asking again will not help.
async fn post(url: &str, body: &Value) -> bool {
    for last in [false, true] {
        let Ok(request) = request(url, body) else {
            return false;
        };
        match status_code(request).await {
            Some(Ok(200..300)) => return true,
            Some(Ok(code)) if code < 500 && code != 429 => return false,
            _ if last => return false,
            _ => Delay::from(RETRY_AFTER).await,
        }
    }
    false
}

fn request(url: &str, body: &Value) -> Result<Request> {
    let headers = Headers::new();
    headers.set("content-type", "application/json")?;
    headers.set(
        "user-agent",
        "Vane/1.0 (+https://github.com/heycupola/vane)",
    )?;
    let mut init = RequestInit::new();
    init.with_method(Method::Post)
        .with_headers(headers)
        .with_redirect(RequestRedirect::Manual)
        .with_body(Some(body.to_string().into()));
    Request::new_with_init(url, &init)
}

/// The message in the shape its receiver reads. Keep in step with `alertBody` in
/// apps/web/lib/alerts.ts, which sends the first one.
fn body(alert_url: &str, project: &str, page: &str, changes: &[(&str, Status)]) -> Value {
    let text = format!("{project}: {}\n{page}", sentence(changes));
    let host = Url::parse(alert_url)
        .ok()
        .and_then(|url| url.host_str().map(str::to_owned));
    match host.as_deref() {
        // Slack reads <…> as a link or a mention.
        Some("hooks.slack.com") => json!({
            "text": text.replace('&', "&amp;").replace('<', "&lt;").replace('>', "&gt;"),
        }),
        // A service called @everyone should not wake everyone.
        Some("discord.com" | "discordapp.com") => json!({
            "content": text,
            "allowed_mentions": { "parse": [] },
        }),
        _ => json!({
            "text": text,
            "project": project,
            "page": page,
            "services": changes
                .iter()
                .map(|(name, status)| json!({ "name": name, "status": status }))
                .collect::<Vec<_>>(),
        }),
    }
}

fn sentence(changes: &[(&str, Status)]) -> String {
    let mut parts: Vec<String> = changes
        .iter()
        .take(NAMED)
        .map(|(name, status)| match status {
            Status::Up => format!("{name} is up again."),
            Status::Degraded => format!("{name} is degraded."),
            _ => format!("{name} is down."),
        })
        .collect();
    if changes.len() > NAMED {
        parts.push(format!("{} more changed.", changes.len() - NAMED));
    }
    parts.join(" ")
}

#[cfg(test)]
mod tests {
    use super::*;

    const PAGE: &str = "https://vane.dev/s/acme";

    #[test]
    fn a_first_good_check_is_not_news() {
        assert!(!is_news(Status::Unknown, Status::Up));
        assert!(!is_news(Status::Down, Status::Down));
        assert!(is_news(Status::Unknown, Status::Down));
        assert!(is_news(Status::Up, Status::Down));
        assert!(is_news(Status::Down, Status::Up));
    }

    #[test]
    fn each_receiver_gets_its_own_shape() {
        let changes = [("<!channel> & co", Status::Down), ("Web", Status::Up)];
        let slack = body(
            "https://hooks.slack.com/services/T/B/x",
            "Acme",
            PAGE,
            &changes,
        );
        assert_eq!(
            slack,
            json!({ "text": "Acme: &lt;!channel&gt; &amp; co is down. Web is up again.\nhttps://vane.dev/s/acme" })
        );
        let discord = body(
            "https://discord.com/api/webhooks/1/x",
            "Acme",
            PAGE,
            &changes,
        );
        assert_eq!(discord["allowed_mentions"]["parse"], json!([]));
        assert!(discord["content"].is_string());
        let other = body("https://acme.com/hook", "Acme", PAGE, &changes);
        assert_eq!(
            other["services"][0],
            json!({ "name": "<!channel> & co", "status": "down" })
        );
        assert_eq!(other["page"], PAGE);
    }

    #[test]
    fn a_long_message_still_fits_discord() {
        let name = "x".repeat(60);
        let changes = vec![(name.as_str(), Status::Degraded); 100];
        let domain = format!("https://{}", "a".repeat(253));
        let body = body(
            "https://discord.com/api/webhooks/1/x",
            &name,
            &domain,
            &changes,
        );
        let content = body["content"].as_str().unwrap();
        assert!(content.contains("80 more changed."));
        assert!(content.chars().count() <= 2000);
    }
}
