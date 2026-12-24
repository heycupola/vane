//! Renders status pages. One HTML document, styles inlined, no JavaScript.

use std::fmt::Write;
use std::sync::LazyLock;

use crate::design::{self, Design};
use crate::model::{Day, HISTORY_DAYS, Incident, Page, Project, Service, Status};

/// tokens.css names its pictures by file; here they are served from `/_vane/`.
static STYLES: LazyLock<String> = LazyLock::new(|| {
    let tokens = include_str!("../../../packages/ui/src/styles/tokens.css");
    let status = include_str!("../../../packages/ui/src/styles/status.css");
    let page = include_str!("page.css");
    format!("{}{status}{page}", tokens.replace("../assets/", "/_vane/"))
});

/// The vane, small, with its pivot at the origin. It takes its colour and its turn from the
/// nearest `data-status`.
const MARK: &str = "<svg class=mark viewBox=\"-10.5 -20.5 31 31\" aria-hidden=true>\
     <path d=\"M0-20.5 5.4 0 0 10.5-5.4 0Z\"/></svg>";
/// The vane as a favicon: broader, and the eye it turns on.
const MARK_BROAD: &str = "M0-20.5 6.3 0 0 10.5-6.3 0Z";
const EYE: &str = "M0-2.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5Z";
/// The vane on its mast with the quarter it turns through: up, leaning, flat.
const RIG: &str = "<svg class=\"rig settles sp-rig\" viewBox=\"-94 -316 410 410\" aria-hidden=true>\
     <path class=arc d=\"M0-292A292 292 0 0 1 292 0\"/>\
     <path class=stops d=\"M0-285V-299M201.5-201.5 211.4-211.4M285 0H299\"/>\
     <path class=mast d=\"M0 7V4000\"/>\
     <g class=turn><path class=lit fill-rule=evenodd d=\"M0-250-11 0 0 70ZM0-4A4 4 0 0 0 0 4Z\"/>\
     <path class=shade fill-rule=evenodd d=\"M0-250 11 0 0 70ZM0-4A4 4 0 0 1 0 4Z\"/></g>\
     <circle class=pin r=\"1.5\"/></svg>";
/// The name: the vane and the word, Host Grotesk Medium, outlined.
const LOCKUP: &str = "<svg class=lockup viewBox=\"-6 -943 2751 1054\" role=img aria-label=Vane>\
     <path fill-rule=evenodd transform=\"translate(147.8 -248) scale(33.6)\" \
     d=\"M0-20.5 4.4 0 0 10.5-4.4 0ZM0-1.65a1.65 1.65 0 1 0 0 3.3 1.65 1.65 0 0 0 0-3.3Z\"/>\
     <path transform=\"translate(535.7 0)\" d=\"M210.7 0 25.9 -496H141.1L277 -104.6L412.3 -496H526.6L341.7 0Z M766.1 12Q708.1 12 667.7 -8.4Q627.3 -28.9 606.4 -63.1Q585.6 -97.3 585.6 -137Q585.6 -216.1 642.8 -258.9Q700 -301.6 793 -301.6Q835.1 -301.6 868 -295.4Q900.9 -289.1 921.6 -282.3V-305Q921.6 -363 890.1 -391.2Q858.6 -419.4 807.3 -419.4Q767.9 -419.4 738.1 -403.4Q708.3 -387.3 700.4 -347.1H594.3Q600.3 -400.6 630.4 -436.3Q660.6 -472 706.9 -490Q753.3 -508 807.3 -508Q915.4 -508 973.5 -453.8Q1031.6 -399.6 1031.6 -305V-174.6Q1031.6 -137.4 1036.1 -120Q1040.6 -102.6 1051.2 -98.2Q1061.9 -93.9 1079.6 -93.9H1085.3V0H1061.1Q1010.6 0 977.4 -15Q944.1 -30 931 -74.6Q906.7 -37.6 865.9 -12.8Q825.1 12 766.1 12ZM788 -74.3Q826 -74.3 853.1 -92.6Q880.3 -110.9 896.6 -141.3Q913 -171.7 917 -207Q895.3 -213.4 864.9 -219.1Q834.6 -224.9 803.7 -224.9Q750.9 -224.9 723.7 -202.7Q696.6 -180.6 696.6 -144.7Q696.6 -114.3 720.7 -94.3Q744.9 -74.3 788 -74.3Z M1157.1 0V-496H1267.1V-417.4Q1291.6 -459.4 1334.6 -483.7Q1377.6 -508 1433.1 -508Q1523.7 -508 1575 -451.7Q1626.3 -395.4 1626.3 -283.9V0H1516.3V-273Q1516.3 -343 1487.5 -378.7Q1458.7 -414.4 1400.6 -414.4Q1342.9 -414.4 1305 -373.1Q1267.1 -331.9 1267.1 -256.4V0Z M1955.4 12Q1881.4 12 1824.6 -20.5Q1767.7 -53 1735.6 -110.9Q1703.4 -168.9 1703.4 -245.6Q1703.4 -323.4 1735.1 -382.6Q1766.7 -441.7 1824 -474.9Q1881.3 -508 1956.3 -508Q2029.4 -508 2083.9 -475.8Q2138.3 -443.6 2168.1 -389.6Q2198 -335.6 2198 -269.3Q2198 -259.3 2198 -247.4Q2198 -235.6 2196.4 -222.1H1783.7V-295.9H2087.7Q2084.7 -352.3 2047.6 -385Q2010.4 -417.7 1955.6 -417.7Q1916.9 -417.7 1883.9 -400.6Q1850.9 -383.4 1831.1 -349.5Q1811.4 -315.6 1811.4 -264.3V-236.1Q1811.4 -185.7 1831 -150.4Q1850.6 -115 1883.2 -96.9Q1915.9 -78.9 1954.9 -78.9Q1998.9 -78.9 2028.9 -98.9Q2058.9 -118.9 2073.1 -152.9H2184Q2170.9 -106.1 2139.3 -68.7Q2107.7 -31.3 2061.1 -9.6Q2014.6 12 1955.4 12Z\"/></svg>";
const MONTHS: [&str; 12] = [
    "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

pub fn status_page(page: &Page, now: i64) -> String {
    let name = escape(&page.project.name);
    let (status, headline) = headline(&page.services);
    let today = now.div_euclid(86_400);

    let mut bar = identity(&page.project, &name);
    if let Some(at) = page.checked_at {
        let _ = write!(bar, "<p class=data>Last checked {}</p>", date_time(at));
    }
    let mut body = head(status, &bar, headline, "");
    body.reserve(32 * 1024);

    body.push_str("<main class=\"sp-wrap sp-main\">");
    if !page.services.is_empty() {
        let _ = write!(
            body,
            "<section class=sp-rows aria-label=Services>\
             <div class=\"sp-axis data\" aria-hidden=true>\
             <p><span>{HISTORY_DAYS} days ago</span><span>Today</span></p><span>Uptime</span></div>"
        );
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

    let design = design::find(page.project.design.as_deref());
    document(&format!("{name} status"), headline, status, design, &body)
}

pub fn message_page(title: &str, text: &str) -> String {
    let body = head(Status::Unknown, "", title, text);
    document(title, text, Status::Unknown, None, &body)
}

/// The vane on its sky as a favicon, turned to the status. Keep in step with tokens.css.
pub fn icon(status: Status) -> String {
    let (top, horizon, ink, turn) = match status {
        Status::Degraded => ("#dfb25d", "#a8782c", "#1d1405", 45),
        Status::Down => ("#19181f", "#dc421c", "#fff", 90),
        Status::Up | Status::Unknown => ("#0b409a", "#3b86e0", "#fff", 0),
    };
    // Lying down, a vane with an eye reads as an eye, so only the upright one keeps it.
    let eye = if turn == 0 { EYE } else { "" };
    format!(
        "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 32 32\">\
         <linearGradient id=\"s\" x2=\"0\" y2=\"1\"><stop stop-color=\"{top}\"/>\
         <stop offset=\"1\" stop-color=\"{horizon}\"/></linearGradient>\
         <rect width=\"32\" height=\"32\" fill=\"url(#s)\"/>\
         <path fill=\"{ink}\" fill-rule=\"evenodd\" \
         transform=\"translate(16 16) scale(.82) rotate({turn}) translate(0 5)\" \
         d=\"{MARK_BROAD}{eye}\"/></svg>"
    )
}

/// Whose page it is: its picture, its name, a line about it and the way to it. `name` must
/// already be safe to put in HTML.
fn identity(project: &Project, name: &str) -> String {
    let mut out = String::from("<div class=sp-id>");
    if let Some(at) = project.logo_at {
        let _ = write!(
            out,
            "<img class=sp-logo src=\"/_vane/logo/{}?v={at}\" alt=\"\" width=40 height=40>",
            escape(&project.id),
        );
    }
    let _ = write!(out, "<div><p class=sp-name>{name}</p>");
    if let Some(about) = project.description.as_deref().map(str::trim)
        && !about.is_empty()
    {
        let _ = write!(out, "<p class=sp-about>{}</p>", escape(about));
    }
    if let Some((href, shown)) = project.link.as_deref().and_then(link) {
        let _ = write!(
            out,
            "<a class=\"sp-link data\" href=\"{}\" rel=nofollow>{}</a>",
            escape(href),
            escape(shown),
        );
    }
    out.push_str("</div></div>");
    out
}

/// A link and how it reads on the page: without its scheme. Anything but the web is no link.
fn link(url: &str) -> Option<(&str, &str)> {
    let rest = url
        .strip_prefix("https://")
        .or_else(|| url.strip_prefix("http://"))?;
    let shown = rest.strip_suffix('/').unwrap_or(rest);
    (!shown.is_empty()).then_some((url, shown))
}

/// The top of a page: the sky for the status, with the vane and the headline on it.
/// `bar`, `headline` and `note` must already be safe to put in HTML.
fn head(status: Status, bar: &str, headline: &str, note: &str) -> String {
    let note = match note {
        "" => String::new(),
        _ => format!("<p class=sp-sub>{note}</p>"),
    };
    // A page that is only a message is all sky.
    let alone = if bar.is_empty() { " sp-alone" } else { "" };
    format!(
        "<header class=\"sky sp-sky{alone}\" data-status={}><div class=sp-wrap>\
         <div class=sp-bar>{bar}</div>{RIG}\
         <div><h1 class=\"display sp-say\">{headline}</h1>{note}</div></div></header>",
        status.as_str()
    )
}

/// `title`, `description` and `body` must already be safe to put in HTML.
fn document(
    title: &str,
    description: &str,
    status: Status,
    design: Option<&Design>,
    body: &str,
) -> String {
    // The top of each sky by day and after dark, for the browser's own frame.
    let (icon, sky, day, dusk) = match status {
        Status::Up => ("icon", "clear", "#093c8e", "#030817"),
        Status::Degraded => ("icon-degraded", "haze", "#cf9f4b", "#110c05"),
        Status::Down => ("icon-down", "storm", "#0f1015", "#050508"),
        Status::Unknown => ("icon", "overcast", "#4d596c", "#07090e"),
    };
    // A design that has its own sky for this weather has its own top of it.
    let (day, dusk) = design
        .and_then(|design| design.top(sky))
        .unwrap_or((day, dusk));
    let (wears, styles) = match design {
        Some(Design { key, css }) => (format!(" data-design={key}"), *css),
        None => (String::new(), ""),
    };
    format!(
        "<!doctype html><html lang=en{wears}><head><meta charset=utf-8>\
         <meta name=viewport content=\"width=device-width,initial-scale=1\">\
         <title>{title}</title><meta name=description content=\"{description}\">\
         <meta name=theme-color content=\"{day}\" media=\"(prefers-color-scheme: light)\">\
         <meta name=theme-color content=\"{dusk}\" media=\"(prefers-color-scheme: dark)\">\
         <link rel=icon href=/_vane/{icon}.svg type=image/svg+xml>\
         <link rel=preload href=/_vane/host-grotesk.woff2 as=font type=font/woff2 crossorigin>\
         <link rel=preload href=/_vane/azeret-mono.woff2 as=font type=font/woff2 crossorigin>\
         <style>{}{styles}</style></head><body>{body}\
         <footer class=\"sp-wrap sp-foot\">Powered by {LOCKUP}</footer></body></html>",
        *STYLES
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
    let _ = write!(
        out,
        "<article class=sp-row><h2 class=sp-n>{}</h2><div class=ticks aria-hidden=true>",
        escape(&service.name),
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
    out.push_str("</div><p class=\"sp-uptime data\">");
    let total: u32 = days.iter().map(|day| day.total()).sum();
    let down: u32 = days.iter().map(|day| day.down).sum();
    if total > 0 {
        let _ = write!(
            out,
            "{}<span class=sp-unit> uptime</span>",
            percent(total - down, total)
        );
    }
    let status = service.current();
    let _ = write!(
        out,
        "</p><p class=sp-state data-status={}>{MARK}<span>{}</span></p></article>",
        status.as_str(),
        status.label(),
    );
}

fn write_incidents(out: &mut String, incidents: &[Incident], now: i64) {
    out.push_str("<section class=sp-incidents><h2 class=label>Incidents</h2>");
    if incidents.is_empty() {
        let _ = write!(
            out,
            "<p class=sp-note>None in the last {HISTORY_DAYS} days</p>"
        );
    } else {
        out.push_str("<ul>");
    }
    for incident in incidents {
        let over = incident.ended_at.is_some();
        let verb = match (incident.status, over) {
            (Status::Down, true) => "was down",
            (Status::Down, false) => "is down",
            (_, true) => "was degraded",
            (_, false) => "is degraded",
        };
        let length = duration(incident.ended_at.unwrap_or(now) - incident.started_at);
        let _ = write!(
            out,
            "<li data-status={}{}><p class=\"sp-when data\">{}</p><h3>{MARK}{} {verb}</h3>\
             <p class=\"sp-long data\">{length}</p></li>",
            incident.status.as_str(),
            if over { "" } else { " class=now" },
            date_time(incident.started_at),
            escape(&incident.name),
        );
    }
    if !incidents.is_empty() {
        out.push_str("</ul>");
    }
    out.push_str("</section>");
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
                description: None,
                link: None,
                design: None,
                logo_at: None,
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

    #[test]
    fn the_sky_follows_the_worst_service() {
        let html = status_page(&page(vec![service("API", Status::Down, None)]), NOW);
        assert!(html.contains("<header class=\"sky sp-sky\" data-status=down>"));
        assert!(html.contains("href=/_vane/icon-down.svg"));
        assert!(icon(Status::Down).contains("rotate(90)"));
        assert!(message_page("Page not found", "").contains("data-status=unknown"));
    }

    #[test]
    fn pictures_are_served_from_the_page_itself() {
        let html = message_page("Page not found", "");
        assert!(html.contains("url(\"/_vane/sky-overcast.webp\")"));
        assert!(html.contains("url(\"/_vane/cloud-overcast.webp\")"));
        assert!(!html.contains("../assets/"));
    }

    #[test]
    fn a_page_says_whose_it_is() {
        let mut page = page(vec![service("API", Status::Up, None)]);
        let plain = status_page(&page, NOW);
        assert!(plain.contains(
            "<div class=sp-id><div><p class=sp-name>Acme &lt;script&gt;</p></div></div>"
        ));
        assert!(!plain.contains("<img"));

        page.project.id = "7f\"><script>".into();
        page.project.logo_at = Some(1_700_000_000);
        page.project.description = Some("  Rockets <b>& more</b>  ".into());
        page.project.link = Some("https://acme.com/?a=\"><script>".into());
        let html = status_page(&page, NOW);
        assert!(!html.contains("<script>"));
        assert!(!html.contains("<b>"));
        assert!(html.contains(
            "<img class=sp-logo src=\"/_vane/logo/7f&quot;&gt;&lt;script&gt;?v=1700000000\" alt=\"\""
        ));
        assert!(html.contains("<p class=sp-about>Rockets &lt;b&gt;&amp; more&lt;/b&gt;</p>"));
        assert!(html.contains(
            "href=\"https://acme.com/?a=&quot;&gt;&lt;script&gt;\" rel=nofollow>acme.com/?a=&quot;&gt;&lt;script&gt;</a>"
        ));
    }

    #[test]
    fn only_the_web_is_linked() {
        assert_eq!(
            link("https://acme.com/"),
            Some(("https://acme.com/", "acme.com"))
        );
        assert_eq!(
            link("http://acme.com/docs/"),
            Some(("http://acme.com/docs/", "acme.com/docs"))
        );
        for url in [
            "javascript:alert(1)",
            "data:text/html,x",
            "//acme.com",
            "https://",
            "",
        ] {
            assert_eq!(link(url), None);
        }
        let mut page = page(vec![]);
        page.project.link = Some("javascript:alert(1)".into());
        page.project.description = Some("   ".into());
        let html = status_page(&page, NOW);
        assert!(!html.contains("sp-link\""));
        assert!(!html.contains("<p class=sp-about>"));
    }

    #[test]
    fn a_page_wears_the_design_its_project_chose() {
        let mut page = page(vec![service("API", Status::Up, None)]);
        let plain = status_page(&page, NOW);
        assert!(plain.contains("<html lang=en><head>"));
        assert!(plain.contains("content=\"#093c8e\" media=\"(prefers-color-scheme: light)\""));
        assert!(!plain.contains("[data-design=\""));

        page.project.design = Some("daybreak".into());
        let html = status_page(&page, NOW);
        assert!(html.contains("<html lang=en data-design=daybreak><head>"));
        assert!(html.contains("[data-design=\"daybreak\"] {"));
        assert!(!html.contains("[data-design=\"midnight\"]"));
        assert!(html.contains("content=\"#aebdee\" media=\"(prefers-color-scheme: light)\""));
        assert!(html.contains("content=\"#070b22\" media=\"(prefers-color-scheme: dark)\""));

        // Daybreak has no storm of its own, so the frame keeps the colour of the storm it shares.
        page.services = vec![service("API", Status::Down, None)];
        let storm = status_page(&page, NOW);
        assert!(storm.contains("content=\"#0f1015\" media=\"(prefers-color-scheme: light)\""));

        // A design that was taken away, or never was one, is the first design.
        page.project.design = Some("\"><script>".into());
        let unknown = status_page(&page, NOW);
        assert!(unknown.contains("<html lang=en><head>"));
        assert!(!unknown.contains("<script>"));
    }
}
