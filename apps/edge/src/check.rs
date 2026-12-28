use std::time::Duration;

use futures_util::future::{Either, ready, select};
use futures_util::{StreamExt, pin_mut, stream};
use serde::Deserialize;
use worker::{
    AbortController, CacheMode, D1Database, Delay, Fetch, Headers, Request, RequestInit, Result,
    console_error, console_warn,
};

use crate::alert::is_news;
use crate::model::Status;
use crate::store;

pub const TIMEOUT: Duration = Duration::from_secs(8);
pub const RETRY_AFTER: Duration = Duration::from_secs(1);
/// How everything we ask over the internet introduces itself.
pub const USER_AGENT: &str = "Vane/1.0 (+https://github.com/heycupola/vane)";
/// Workers allow six connections waiting for headers. Starting more would only
/// leave them queued while their timeout runs.
pub const CONCURRENCY: usize = 6;
const WRITE_BATCH: usize = 25;
/// Cloudflare stops a cron run after 15 minutes. A round that got that far has lost its lock.
const LOCK_SECONDS: i64 = 15 * 60;

#[derive(Debug, Deserialize)]
pub struct Check {
    pub id: String,
    pub project_id: String,
    pub name: String,
    pub url: Option<String>,
    #[serde(rename = "override")]
    pub manual: Option<Status>,
    pub status: Status,
}

pub struct Checked {
    pub check: Check,
    pub status: Status,
}

/// One round: look at every service and write down what we saw. Returns what changed.
pub async fn round(db: &D1Database, now: i64) -> Result<Vec<Checked>> {
    if !store::lock(db, now, now + LOCK_SECONDS).await? {
        console_warn!("skipped a round: the last one is still running");
        return Ok(Vec::new());
    }
    let checks = store::checks(db, now).await?;
    let mut results = stream::iter(checks)
        .map(|check| async move {
            let status = observe(&check).await?;
            Some(Checked { check, status })
        })
        .buffer_unordered(CONCURRENCY)
        .filter_map(ready)
        .chunks(WRITE_BATCH);
    let mut news = Vec::new();
    while let Some(batch) = results.next().await {
        // One bad batch should not cost the others their minute.
        match store::record(db, &batch, now).await {
            Ok(()) => news.extend(
                batch
                    .into_iter()
                    .filter(|one| is_news(one.check.status, one.status)),
            ),
            Err(error) => console_error!("could not record {} results: {error}", batch.len()),
        }
    }
    store::unlock(db, now).await?;
    Ok(news)
}

/// What the service is doing, or `None` when we were unable to look.
async fn observe(check: &Check) -> Option<Status> {
    if check.manual.is_some() {
        return check.manual;
    }
    let Some(url) = &check.url else {
        return Some(Status::Up);
    };
    let mut ok = answers(url).await?;
    if !ok && check.status != Status::Down {
        // One dropped packet is not an outage.
        Delay::from(RETRY_AFTER).await;
        ok = answers(url).await?;
    }
    Some(if ok { Status::Up } else { Status::Down })
}

/// What an answer says about a service. A 429 only says that we may not ask right now: workers
/// share their addresses with many others, and a busy site limits them all together.
fn verdict(code: u16) -> Option<bool> {
    match code {
        429 => None,
        _ => Some((200..400).contains(&code)),
    }
}

/// Whether the URL responds with a 2xx or 3xx in time. `None` when we were not allowed to ask,
/// by Cloudflare or by the site, which says nothing about the service.
async fn answers(url: &str) -> Option<bool> {
    let headers = Headers::new();
    let _ = headers.set("user-agent", USER_AGENT);
    let mut init = RequestInit::new();
    init.with_headers(headers).with_cache(CacheMode::NoStore);
    let Ok(request) = Request::new_with_init(url, &init) else {
        return Some(false);
    };

    match status_code(request).await {
        Some(Ok(code)) => {
            let ok = verdict(code);
            if ok != Some(true) {
                console_warn!("{url} answered {code}");
            }
            ok
        }
        Some(Err(error)) if error.to_string().contains("subrequests") => {
            console_error!("could not check {url}: {error}");
            None
        }
        Some(Err(error)) => {
            console_warn!("{url} did not answer: {error}");
            Some(false)
        }
        None => {
            console_warn!("{url} took too long");
            Some(false)
        }
    }
}

/// What a request is answered with, or `None` when that takes too long.
pub async fn status_code(request: Request) -> Option<Result<u16>> {
    let controller = AbortController::default();
    let signal = controller.signal();
    let fetch = Fetch::Request(request);
    let code = {
        let response = fetch.send_with_signal(&signal);
        let timeout = Delay::from(TIMEOUT);
        pin_mut!(response, timeout);
        match select(response, timeout).await {
            Either::Left((response, _)) => Some(response.map(|response| response.status_code())),
            Either::Right(_) => None,
        }
    };
    // Either it is late or we have the status. The body is of no interest.
    controller.abort();
    code
}

#[cfg(test)]
mod tests {
    use super::verdict;

    #[test]
    fn being_told_to_slow_down_is_not_an_outage() {
        assert_eq!(verdict(429), None);
        for code in [200, 204, 301, 304] {
            assert_eq!(verdict(code), Some(true), "{code}");
        }
        for code in [400, 403, 404, 500, 503] {
            assert_eq!(verdict(code), Some(false), "{code}");
        }
    }
}
