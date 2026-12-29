//! Serves public status pages and runs the checks behind them.

mod alert;
mod check;
mod design;
mod feed;
mod host;
mod json;
mod mail;
mod model;
mod page;
mod store;

use check::Checked;
use host::{Target, View};
use model::Status;
use worker::{
    Cache, Context, D1Database, Date, Env, Method, Request, Response, Result, ScheduleContext,
    ScheduledEvent, console_error, event,
};

/// A cached page younger than this is served as is.
const FRESH: i64 = 15;
/// Up to this age it is still served, and replaced in the background.
const STALE: i64 = 60;
/// After that it is only a fallback for when the database cannot be reached.
const KEEP: i64 = 86_400;
const RENDERED_AT: &str = "x-rendered-at";

fn now() -> i64 {
    (Date::now().as_millis() / 1000) as i64
}

#[event(fetch)]
async fn fetch(req: Request, env: Env, ctx: Context) -> Result<Response> {
    if !matches!(req.method(), Method::Get | Method::Head) {
        return Response::error("Method not allowed", 405);
    }
    let path = req.path();
    if let Some((bytes, kind)) = file(&path) {
        return asset(Response::from_bytes(bytes.to_vec())?, kind);
    }
    match path.as_str() {
        "/_vane/icon.svg" | "/favicon.ico" => return icon(Status::Up),
        "/_vane/icon-degraded.svg" => return icon(Status::Degraded),
        "/_vane/icon-down.svg" => return icon(Status::Down),
        _ => {}
    }
    if let Some(project) = path.strip_prefix("/_vane/logo/") {
        return logo(&req, &env, project).await;
    }

    let root = env.var("ROOT_DOMAIN")?.to_string();
    let host = req.headers().get("host")?.unwrap_or_default();
    let Some((target, view)) = host::resolve(&host, &path, &root) else {
        return no_page();
    };

    let cache = Cache::default();
    let part = match view {
        View::Page => "",
        View::Feed => "/feed",
        View::Badge => "/badge",
        View::Summary => "/summary",
        View::Status => "/status",
    };
    let key = match &target {
        Target::Slug(name) => format!("https://cache.vane/slug/{name}{part}"),
        Target::Domain(name) => format!("https://cache.vane/domain/{name}{part}"),
    };
    let cached = cache.get(&key, false).await.unwrap_or_default();
    let age = cached.as_ref().and_then(|response| {
        let at = response.headers().get(RENDERED_AT).ok()??;
        Some(now() - at.parse::<i64>().ok()?)
    });

    let db = env.d1("DB")?;
    match (cached, age) {
        (Some(page), Some(age)) if age < FRESH => public(page),
        (Some(page), Some(age)) if age < STALE => {
            ctx.wait_until(async move {
                if let Err(error) = render(&db, &target, view, &root, &cache, &key).await {
                    console_error!("could not refresh {key}: {error}");
                }
            });
            public(page)
        }
        (cached, _) => match render(&db, &target, view, &root, &cache, &key).await {
            Ok(Some(page)) => public(page),
            Ok(None) => no_page(),
            Err(error) => {
                console_error!("could not render {key}: {error}");
                match cached {
                    Some(page) => public(page),
                    None => html(
                        page::message_page(
                            "Status unavailable",
                            "We could not load this page. Please reload it in a minute.",
                        ),
                        503,
                    ),
                }
            }
        },
    }
}

#[event(scheduled)]
async fn scheduled(event: ScheduledEvent, env: Env, _ctx: ScheduleContext) {
    // The minute this round was meant for, so a late start still counts towards it.
    let now = (event.schedule() / 1000.0) as i64;
    if let Err(error) = run(&env, now).await {
        console_error!("round failed: {error}");
    }
}

async fn run(env: &Env, now: i64) -> Result<()> {
    let db = env.d1("DB")?;
    let news = check::round(&db, now).await?;
    let root = env.var("ROOT_DOMAIN")?.to_string();
    let post = mail::Post::new(env);
    if let Err(error) = tell(&db, &news, &root, post.is_some(), now).await {
        console_error!("could not send alerts: {error}");
    }
    if let Some(post) = post {
        store::queue_timed(&db, now).await?;
        post.deliver(&db, now).await?;
    }
    if now.rem_euclid(86_400) < 60 {
        store::prune(&db, now).await?;
    }
    Ok(())
}

/// Tells the owners of projects that had news: at their webhook, and in an email if `mails`.
async fn tell(db: &D1Database, news: &[Checked], root: &str, mails: bool, now: i64) -> Result<()> {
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
    if mails {
        let since = store::recovered(db, now).await?;
        let services = mail::services(news, &receivers, &since, root, now);
        // A webhook should hear even when this does not work.
        if let Err(error) = store::queue_services(db, &services, now).await {
            console_error!("could not queue mails: {error}");
        }
    }
    let refused = alert::send(news, &receivers, root).await;
    if mails && !refused.is_empty() {
        store::queue_webhooks(db, &mail::webhooks(&refused), now).await?;
    }
    Ok(())
}

async fn render(
    db: &D1Database,
    target: &Target,
    view: View,
    root: &str,
    cache: &Cache,
    key: &str,
) -> Result<Option<Response>> {
    let now = now();
    let Some(page) = store::page(db, target, root, now).await? else {
        // Deleted or disconnected: do not keep serving the old copy.
        let _ = cache.delete(key, false).await;
        return Ok(None);
    };
    let mut response = html(
        match view {
            View::Page => page::status_page(&page, now),
            View::Feed => feed::feed(&page, root, now),
            View::Badge => page::badge(&page),
            View::Summary => json::summary(&page, now),
            View::Status => json::status(&page),
        },
        200,
    )?;
    let headers = response.headers_mut();
    headers.set("cache-control", &format!("public, max-age={KEEP}"))?;
    match view {
        View::Page => {}
        View::Feed => headers.set("content-type", "application/atom+xml; charset=utf-8")?,
        View::Badge => headers.set("content-type", "image/svg+xml")?,
        View::Summary | View::Status => {
            headers.set("content-type", "application/json; charset=utf-8")?;
            // Anyone may read it, a script on another site included.
            headers.set("access-control-allow-origin", "*")?;
        }
    }
    headers.set(RENDERED_AT, &now.to_string())?;
    if let Err(error) = cache.put(key, response.cloned()?).await {
        console_error!("could not cache {key}: {error}");
    }
    Ok(Some(response))
}

/// What the cache keeps for a day, a browser keeps for seconds.
fn public(response: Response) -> Result<Response> {
    let headers = response.headers().clone();
    headers.set("cache-control", &format!("public, max-age={FRESH}"))?;
    Ok(response.with_headers(headers))
}

fn no_page() -> Result<Response> {
    html(
        page::message_page(
            "No status page here",
            "Nothing has been published at this address.",
        ),
        404,
    )
}

fn html(body: String, status: u16) -> Result<Response> {
    let mut response = Response::from_html(body)?.with_status(status);
    let headers = response.headers_mut();
    headers.set(
        "content-security-policy",
        "default-src 'none'; style-src 'unsafe-inline'; font-src 'self'; img-src 'self'; \
         base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
    )?;
    headers.set("x-content-type-options", "nosniff")?;
    headers.set("referrer-policy", "strict-origin-when-cross-origin")?;
    headers.set("cache-control", "no-store")?;
    Ok(response)
}

/// A project's picture. A page asks for it by when it was set, so its address changes whenever
/// the picture does, and a copy asked for that way can be kept.
async fn logo(req: &Request, env: &Env, project: &str) -> Result<Response> {
    let named = !project.is_empty()
        && project.len() <= 64
        && project
            .bytes()
            .all(|byte| byte.is_ascii_alphanumeric() || byte == b'-');
    if !named {
        return Response::error("Not found", 404);
    }
    let version: Option<i64> = req
        .url()?
        .query_pairs()
        .find(|(name, _)| name == "v")
        .and_then(|(_, value)| value.parse().ok());
    let cache = Cache::default();
    let key = version.map(|version| format!("https://cache.vane/logo/{project}/{version}"));
    if let Some(key) = &key
        && let Some(kept) = cache.get(key, false).await.unwrap_or_default()
    {
        return Ok(kept);
    }
    let Some(found) = store::logo(&env.d1("DB")?, project).await? else {
        return Response::error("Not found", 404);
    };
    // Only what the dashboard stores: a picture a browser draws and never runs.
    let kind = match found.kind.as_str() {
        "image/png" => "image/png",
        "image/webp" => "image/webp",
        _ => return Response::error("Not found", 404),
    };
    let mut response = asset(Response::from_bytes(found.image)?, kind)?;
    match key {
        Some(key) if found.logo_at == version => {
            if let Err(error) = cache.put(&key, response.cloned()?).await {
                console_error!("could not cache {key}: {error}");
            }
        }
        // Asked for by any other time, it is not kept: that time may be the next picture's.
        _ => response.headers_mut().set("cache-control", "no-store")?,
    }
    Ok(response)
}

/// What a page asks for besides its own HTML: the fonts, the cloud and grain of its
/// sky, and the pictures in emails.
fn file(path: &str) -> Option<(&'static [u8], &'static str)> {
    macro_rules! from_ui {
        ($name:literal) => {
            include_bytes!(concat!("../../../packages/ui/src/assets/", $name)).as_slice()
        };
    }
    Some(match path.strip_prefix("/_vane/")? {
        "host-grotesk.woff2" => (from_ui!("host-grotesk.woff2"), "font/woff2"),
        "azeret-mono.woff2" => (from_ui!("azeret-mono.woff2"), "font/woff2"),
        "grain.webp" => (from_ui!("grain.webp"), "image/webp"),
        "sky-clear.webp" => (from_ui!("sky-clear.webp"), "image/webp"),
        "sky-clear-dusk.webp" => (from_ui!("sky-clear-dusk.webp"), "image/webp"),
        "sky-haze.webp" => (from_ui!("sky-haze.webp"), "image/webp"),
        "sky-haze-dusk.webp" => (from_ui!("sky-haze-dusk.webp"), "image/webp"),
        "sky-storm.webp" => (from_ui!("sky-storm.webp"), "image/webp"),
        "sky-storm-dusk.webp" => (from_ui!("sky-storm-dusk.webp"), "image/webp"),
        "sky-overcast.webp" => (from_ui!("sky-overcast.webp"), "image/webp"),
        "sky-overcast-dusk.webp" => (from_ui!("sky-overcast-dusk.webp"), "image/webp"),
        "cloud-clear.webp" => (from_ui!("cloud-clear.webp"), "image/webp"),
        "cloud-haze.webp" => (from_ui!("cloud-haze.webp"), "image/webp"),
        "cloud-storm.webp" => (from_ui!("cloud-storm.webp"), "image/webp"),
        "cloud-overcast.webp" => (from_ui!("cloud-overcast.webp"), "image/webp"),
        "mail-clear.jpg" => (from_ui!("mail-clear.jpg"), "image/jpeg"),
        "mail-haze.jpg" => (from_ui!("mail-haze.jpg"), "image/jpeg"),
        "mail-storm.jpg" => (from_ui!("mail-storm.jpg"), "image/jpeg"),
        "mail-overcast.jpg" => (from_ui!("mail-overcast.jpg"), "image/jpeg"),
        _ => return None,
    })
}

fn icon(status: Status) -> Result<Response> {
    asset(Response::ok(page::icon(status))?, "image/svg+xml")
}

fn asset(mut response: Response, content_type: &str) -> Result<Response> {
    let headers = response.headers_mut();
    headers.set("content-type", content_type)?;
    headers.set("x-content-type-options", "nosniff")?;
    headers.set("cache-control", "public, max-age=604800")?;
    // An email has no origin of its own, and asks for its fonts from here.
    headers.set("access-control-allow-origin", "*")?;
    Ok(response)
}
