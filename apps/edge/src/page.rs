//! Renders status pages. One HTML document, styles inlined, no JavaScript.

use std::fmt::Write;

use crate::model::{Day, HISTORY_DAYS, Incident, Page, Service, Status};

const TOKENS: &str = include_str!("../../../packages/ui/src/styles/tokens.css");
const STYLES: &str = include_str!("page.css");
const VANE: &str =
    "M16 1l6 11.5-4.6-1.55v9.55l4.1 3.25V31L16 26.75 10.5 31v-7.25l4.1-3.25v-9.55L10 12.5z";
/// The mark on the dial's rim that the vane points at. It turns with the vane.
const POINTER: &str = "M15.45-4.6h1.1v3.2h-1.1z";
/// The three places the vane can come to rest.
const STOPS: &str = "M16-4.4v2.8M28.45 3.55l1.98-1.98M33.6 16h2.8";
const MONTHS: [&str; 12] = [
    "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

pub fn status_page(page: &Page, now: i64) -> String {
    let name = escape(&page.project.name);
    let (status, headline) = headline(&page.services);
    let today = now.div_euclid(86_400);
    let mut body = String::with_capacity(32 * 1024);

    let _ = write!(body, "<header><p class=name>{name}</p>");
    if let Some(at) = page.checked_at {
        let _ = write!(body, "<p class=soft>Last checked {}</p>", date_time(at));
    }
    let _ = write!(
        body,
        "</header><main><div class=hero>{}<h1>{headline}</h1></div>",
        dial(status)
    );

    if !page.services.is_empty() {
        body.push_str("<section class=services aria-label=Services>");
        for service in &page.services {
            let days: Vec<&Day> = page
                .days
                .iter()
                .filter(|day| day.service_id == service.id)
                .collect();
            write_service(&mut body, service, &days, today);
        }
        body.push_str("</section>");
        write_incidents(&mut body, &page.incidents, now);
    }
    body.push_str("</main>");

    document(&format!("{name} status"), headline, &body)
}

pub fn message_page(title: &str, text: &str) -> String {
    let body = format!(
        "<main class=message>{}<h1>{title}</h1><p class=soft>{text}</p></main>",
        dial(Status::Unknown)
    );
    document(title, text, &body)
}

/// `title`, `description` and `body` must already be safe to put in HTML.
fn document(title: &str, description: &str, body: &str) -> String {
    format!(
        "<!doctype html><html lang=en><head><meta charset=utf-8>\
         <meta name=viewport content=\"width=device-width,initial-scale=1\">\
         <title>{title}</title><meta name=description content=\"{description}\">\
         <link rel=icon href=/_vane/icon.svg type=image/svg+xml>\
         <link rel=preload href=/_vane/geist.woff2 as=font type=font/woff2 crossorigin>\
         <link rel=preload href=/_vane/serif.woff2 as=font type=font/woff2 crossorigin>\
         <style>{TOKENS}{STYLES}</style></head><body>{body}\
         <footer>Powered by <svg viewBox=\"10 1 12 30\" aria-hidden=true><path d=\"{VANE}\"/></svg>\
         <b>vane</b></footer></body></html>"
    )
}

fn headline(services: &[Service]) -> (Status, &'static str) {
    let count = |status| services.iter().filter(|s| s.current() == status).count();
    let down = count(Status::Down);
    if services.is_empty() {
        (Status::Unknown, "No services yet")
    } else if down == services.len() {
        (Status::Down, "All systems down")
    } else if down > 0 {
        (Status::Down, "Some systems are down")
    } else if count(Status::Degraded) > 0 {
        (Status::Degraded, "Some systems are degraded")
    } else if count(Status::Up) > 0 {
        (Status::Up, "All systems operational")
    } else {
        (Status::Unknown, "Waiting for the first check")
    }
}

fn write_service(out: &mut String, service: &Service, days: &[&Day], today: i64) {
    let status = service.current();
    let _ = write!(
        out,
        "<article><div class=row><h2>{}</h2><p class={}>{}{}</p></div><div class=ticks aria-hidden=true>",
        escape(&service.name),
        status.as_str(),
        status.label(),
        vane(status),
    );
    for day in today - HISTORY_DAYS + 1..=today {
        match days.iter().find(|entry| entry.day == day) {
            Some(entry) => {
                let _ = write!(
                    out,
                    "<i class={} data-tip=\"{} · {}\"></i>",
                    entry.status().as_str(),
                    date(day),
                    percent(entry.total() - entry.down, entry.total()),
                );
            }
            None => out.push_str("<i></i>"),
        }
    }
    let total: u32 = days.iter().map(|day| day.total()).sum();
    let down: u32 = days.iter().map(|day| day.down).sum();
    let uptime = if total == 0 {
        "No history yet".to_owned()
    } else {
        format!("{} uptime", percent(total - down, total))
    };
    let _ = write!(
        out,
        "</div><div class=axis><span>{HISTORY_DAYS} days ago</span><span>{uptime}</span><span>Today</span></div></article>"
    );
}

fn write_incidents(out: &mut String, incidents: &[Incident], now: i64) {
    out.push_str("<section class=incidents><h2>Incidents</h2>");
    if incidents.is_empty() {
        let _ = write!(
            out,
            "<p class=soft>None in the last {HISTORY_DAYS} days.</p>"
        );
    } else {
        out.push_str("<ul>");
    }
    for incident in incidents {
        let verb = match incident.status {
            Status::Down => "was down",
            _ => "was degraded",
        };
        let ongoing = match incident.status {
            Status::Down => "is down",
            _ => "is degraded",
        };
        let length = duration(incident.ended_at.unwrap_or(now) - incident.started_at);
        let _ = write!(
            out,
            "<li>{}<div><h3>{} {}</h3><p class=soft>{}</p></div><p class=soft>{length}</p></li>",
            vane(incident.status),
            escape(&incident.name),
            if incident.ended_at.is_some() {
                verb
            } else {
                ongoing
            },
            date_time(incident.started_at),
        );
    }
    if !incidents.is_empty() {
        out.push_str("</ul>");
    }
    out.push_str("</section>");
}

fn vane(status: Status) -> String {
    format!(
        "<svg class=\"vane small\" data-status={} viewBox=\"0 0 32 32\" fill=currentColor aria-hidden=true><path d=\"{VANE}\"/></svg>",
        status.as_str()
    )
}

/// The vane on its dial, for the top of the page.
fn dial(status: Status) -> String {
    format!(
        "<svg class=dial data-status={} viewBox=\"-6 -6 44 44\" aria-hidden=true>\
         <circle class=face cx=16 cy=16 r=21.5 /><circle class=rose cx=16 cy=16 r=19 pathLength=72 />\
         <path class=stops d=\"{STOPS}\"/><path class=needle d=\"{POINTER}{VANE}\"/></svg>",
        status.as_str()
    )
}

fn escape(text: &str) -> String {
    let mut out = String::with_capacity(text.len());
    for c in text.chars() {
        match c {
            '&' => out.push_str("&amp;"),
            '<' => out.push_str("&lt;"),
            '>' => out.push_str("&gt;"),
            '"' => out.push_str("&quot;"),
            '\'' => out.push_str("&#39;"),
            _ => out.push(c),
        }
    }
    out
}

/// Two decimals, rounded down, so 99.999% never reads as 100%.
fn percent(part: u32, total: u32) -> String {
    let basis = u64::from(part) * 10_000 / u64::from(total.max(1));
    let (whole, rest) = (basis / 100, basis % 100);
    match rest {
        0 => format!("{whole}%"),
        _ if rest % 10 == 0 => format!("{whole}.{}%", rest / 10),
        _ => format!("{whole}.{rest:02}%"),
    }
}

fn duration(seconds: i64) -> String {
    let minutes = (seconds / 60).max(1);
    match minutes {
        0..60 => format!("{minutes} min"),
        60..1440 => format!("{} h {} min", minutes / 60, minutes % 60),
        _ => format!("{} d {} h", minutes / 1440, minutes % 1440 / 60),
    }
}

fn date(day: i64) -> String {
    let (month, day) = month_day(day);
    format!("{} {day}", MONTHS[month])
}

fn date_time(at: i64) -> String {
    let minutes = at.rem_euclid(86_400) / 60;
    format!(
        "{}, {:02}:{:02} UTC",
        date(at.div_euclid(86_400)),
        minutes / 60,
        minutes % 60
    )
}

/// Zero-based month and day of month for a day since the Unix epoch.
/// Howard Hinnant's `civil_from_days`.
fn month_day(day: i64) -> (usize, i64) {
    let z = day + 719_468;
    let doe = z.rem_euclid(146_097);
    let yoe = (doe - doe / 1460 + doe / 36_524 - doe / 146_096) / 365;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let day = doy - (153 * mp + 2) / 5 + 1;
    (((mp + 2) % 12) as usize, day)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::model::Project;

    const NOW: i64 = 1_798_034_400; // Dec 23, 2026, 14:00 UTC

    fn service(name: &str, status: Status, manual: Option<Status>) -> Service {
        Service {
            id: name.into(),
            name: name.into(),
            manual,
            status,
        }
    }

    fn page(services: Vec<Service>) -> Page {
        Page {
            project: Project {
                id: "p".into(),
                name: "Acme <script>".into(),
            },
            services,
            days: vec![],
            incidents: vec![],
            checked_at: Some(NOW),
        }
    }

    #[test]
    fn formats_dates() {
        assert_eq!(date_time(NOW), "Dec 23, 14:00 UTC");
        assert_eq!(date(0), "Jan 1");
        assert_eq!(date(19_782), "Feb 29");
        assert_eq!(date(19_783), "Mar 1");
    }

    #[test]
    fn formats_numbers() {
        assert_eq!(percent(1, 1), "100%");
        assert_eq!(percent(99_999, 100_000), "99.99%");
        assert_eq!(percent(995, 1000), "99.5%");
        assert_eq!(percent(9905, 10_000), "99.05%");
        assert_eq!(duration(20), "1 min");
        assert_eq!(duration(3_900), "1 h 5 min");
        assert_eq!(duration(90_000), "1 d 1 h");
    }

    #[test]
    fn headline_follows_the_worst_service() {
        let up = || service("a", Status::Up, None);
        assert_eq!(headline(&[]).1, "No services yet");
        assert_eq!(headline(&[up()]).0, Status::Up);
        assert_eq!(
            headline(&[up(), service("b", Status::Down, None)]).1,
            "Some systems are down"
        );
        assert_eq!(
            headline(&[service("b", Status::Down, None)]).1,
            "All systems down"
        );
        // Set by hand, so the failing check does not count.
        assert_eq!(
            headline(&[service("b", Status::Down, Some(Status::Up))]).0,
            Status::Up
        );
    }

    #[test]
    fn a_day_falls_at_five_percent() {
        let day = |up, degraded, down| Day {
            service_id: "a".into(),
            day: 0,
            up,
            degraded,
            down,
        };
        assert_eq!(day(0, 0, 0).status(), Status::Unknown);
        assert_eq!(day(1440, 0, 0).status(), Status::Up);
        assert_eq!(day(1439, 0, 1).status(), Status::Degraded);
        assert_eq!(day(95, 0, 5).status(), Status::Down);
    }

    #[test]
    fn escapes_names_and_draws_every_day() {
        let html = status_page(&page(vec![service("API & co", Status::Up, None)]), NOW);
        assert!(!html.contains("<script>"));
        assert!(html.contains("API &amp; co"));
        assert_eq!(html.matches("<i>").count(), HISTORY_DAYS as usize);
    }
}
