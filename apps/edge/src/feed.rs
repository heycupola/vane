//! What happened, as an Atom feed, for those who would rather be told.

use std::fmt::Write;

use crate::model::Page;
use crate::page::{civil, duration, escape, verb, when};

/// How much of a notice goes in its title.
const TITLE: usize = 80;

struct Entry {
    /// Never used for anything else, and the same wherever the page is read.
    id: String,
    updated: i64,
    title: String,
    text: String,
}

pub fn feed(page: &Page, root: &str, now: i64) -> String {
    let incidents = page.incidents.iter().map(|incident| {
        let mut title = format!("{} {}", incident.name, verb(incident));
        if let Some(end) = incident.ended_at {
            let _ = write!(title, " for {}", duration(end - incident.started_at));
        }
        Entry {
            // SQLite may give the number of a deleted incident to the next one.
            id: format!("incident/{}-{}", incident.id, incident.started_at),
            updated: incident.ended_at.unwrap_or(incident.started_at),
            title,
            text: String::new(),
        }
    });
    let notices = page.notices.iter().map(|notice| {
        let line = notice.text.lines().next().unwrap_or_default();
        let mut title: String = line.chars().take(TITLE).collect();
        if title.len() < line.len() {
            title.push('…');
        }
        Entry {
            id: format!("notice/{}", notice.id),
            updated: notice.created_at,
            title,
            // Read at any time, so it says when, and not whether that is still to come.
            text: format!("{}\n{}", when(notice, notice.starts_at), notice.text),
        }
    });
    let mut entries: Vec<Entry> = incidents.chain(notices).collect();
    entries.sort_by_key(|entry| std::cmp::Reverse(entry.updated));

    let url = escape(&page.url);
    let root = escape(root);
    let name = escape(&page.project.name);
    let updated = entries
        .first()
        .map_or(page.checked_at.unwrap_or(now), |entry| entry.updated);
    let mut out = format!(
        "<?xml version=\"1.0\" encoding=\"utf-8\"?>\n\
         <feed xmlns=\"http://www.w3.org/2005/Atom\"><title>{name} status</title>\
         <id>tag:{root},2026:project/{}</id><updated>{}</updated>\
         <link href=\"{url}\"/><link rel=\"self\" href=\"{url}/feed.xml\"/>\
         <author><name>{name}</name></author>",
        escape(&page.project.id),
        rfc3339(updated),
    );
    for entry in entries {
        let _ = write!(
            out,
            "<entry><title>{}</title><id>tag:{root},2026:{}</id><updated>{}</updated>\
             <link href=\"{url}\"/><content>{}</content></entry>",
            escape(&entry.title),
            escape(&entry.id),
            rfc3339(entry.updated),
            escape(if entry.text.is_empty() {
                &entry.title
            } else {
                &entry.text
            }),
        );
    }
    out.push_str("</feed>");
    out
}

fn rfc3339(at: i64) -> String {
    let (year, month, day) = civil(at.div_euclid(86_400));
    let seconds = at.rem_euclid(86_400);
    format!(
        "{year:04}-{:02}-{day:02}T{:02}:{:02}:{:02}Z",
        month + 1,
        seconds / 3600,
        seconds / 60 % 60,
        seconds % 60
    )
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::model::{Incident, Notice, Project, Status};

    const NOW: i64 = 1_798_034_400; // Dec 23, 2026, 14:00 UTC

    #[test]
    fn tells_the_latest_first_and_escapes_it() {
        let incident = |id, started_at, ended_at| Incident {
            id,
            name: "API <1>".into(),
            status: Status::Down,
            started_at,
            ended_at,
        };
        let page = Page {
            url: "https://vane.dev/s/acme".into(),
            project: Project {
                id: "p".into(),
                name: "Acme & co".into(),
                description: None,
                link: None,
                design: None,
                logo_at: None,
            },
            services: vec![],
            days: vec![],
            incidents: vec![
                incident(2, NOW - 60, None),
                incident(1, NOW - 7200, Some(NOW - 3600)),
            ],
            notices: vec![Notice {
                id: "n".into(),
                text: format!("{}\nSecond line", "é".repeat(90)),
                starts_at: NOW + 3600,
                ends_at: None,
                created_at: NOW - 600,
            }],
            checked_at: Some(NOW),
        };
        let xml = feed(&page, "vane.dev", NOW);
        let place = |text: &str| xml.find(text).unwrap_or_else(|| panic!("{text}"));
        assert!(place("API &lt;1&gt; is down<") < place("ééé"));
        assert!(place("ééé") < place("API &lt;1&gt; was down for 1 h 0 min<"));
        assert!(xml.contains(&format!("<title>{}…</title>", "é".repeat(80))));
        assert!(xml.contains("<content>Dec 23, 15:00 UTC\n"));
        assert!(xml.contains("<title>Acme &amp; co status</title>"));
        assert!(xml.contains("<updated>2026-12-23T13:59:00Z</updated>"));
        assert!(xml.contains("tag:vane.dev,2026:incident/1-1798027200<"));
    }

    #[test]
    fn a_quiet_page_is_still_a_feed() {
        assert_eq!(rfc3339(0), "1970-01-01T00:00:00Z");
        assert_eq!(rfc3339(NOW + 61), "2026-12-23T14:01:01Z");
    }
}
