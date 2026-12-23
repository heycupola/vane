//! Serves public status pages and runs the checks behind them.

mod check;
mod host;
mod model;
mod page;
mod store;

use host::Target;
use worker::{
    Cache, Context, D1Database, Date, Env, Method, Request, Response, Result, ScheduleContext,
    ScheduledEvent, console_error, event,
};

const FONT: &[u8] = include_bytes!("../../../packages/ui/src/assets/geist.woff2");
const SERIF: &[u8] = include_bytes!("../../../packages/ui/src/assets/instrument-serif.woff2");
const ICON: &str = include_str!("../../../packages/ui/src/assets/vane.svg");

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
    match req.path().as_str() {
        "/_vane/geist.woff2" => return asset(Response::from_bytes(FONT.to_vec())?, "font/woff2"),
        "/_vane/serif.woff2" => return asset(Response::from_bytes(SERIF.to_vec())?, "font/woff2"),
        "/_vane/icon.svg" | "/favicon.ico" => return asset(Response::ok(ICON)?, "image/svg+xml"),
        "/" => {}
        _ => {
            return html(
                page::message_page("Page not found", "There is nothing at this address."),
                404,
            );
        }
    }

    let root = env.var("ROOT_DOMAIN")?.to_string();
    let host = req.headers().get("host")?.unwrap_or_default();
    let Some(target) = host::resolve(&host, &root) else {
        return no_page();
    };

    let cache = Cache::default();
    let key = match &target {
        Target::Slug(name) => format!("https://cache.vane/slug/{name}"),
        Target::Domain(name) => format!("https://cache.vane/domain/{name}"),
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
                if let Err(error) = render(&db, &target, &cache, &key).await {
                    console_error!("could not refresh {key}: {error}");
                }
            });
            public(page)
        }
        (cached, _) => match render(&db, &target, &cache, &key).await {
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
    check::round(&db, now).await?;
    if now.rem_euclid(86_400) < 60 {
        store::prune(&db, now).await?;
    }
    Ok(())
}

async fn render(
    db: &D1Database,
    target: &Target,
    cache: &Cache,
    key: &str,
) -> Result<Option<Response>> {
    let now = now();
    let Some(page) = store::page(db, target, now).await? else {
        // Deleted or disconnected: do not keep serving the old copy.
        let _ = cache.delete(key, false).await;
        return Ok(None);
    };
    let mut response = html(page::status_page(&page, now), 200)?;
    let headers = response.headers_mut();
    headers.set("cache-control", &format!("public, max-age={KEEP}"))?;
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

fn asset(mut response: Response, content_type: &str) -> Result<Response> {
    let headers = response.headers_mut();
    headers.set("content-type", content_type)?;
    headers.set("cache-control", "public, max-age=604800")?;
    Ok(response)
}
