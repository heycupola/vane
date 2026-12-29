//! The status of a page for programs, in the format of Statuspage's `/api/v2`, which many tools
//! already read. Every field of that format is here, and null where we have nothing to say.

use serde_json::{Value, json};

use crate::feed::rfc3339;
use crate::model::{Incident, Notice, Page, Service, Status};
use crate::page::{headline, verb};

/// How the page is doing, in one line.
pub fn status(page: &Page) -> String {
    json!({ "page": about(page), "status": overall(page) }).to_string()
}

/// That, with every service, what is wrong now and what is planned.
pub fn summary(page: &Page, now: i64) -> String {
    let (planned, notices): (Vec<&Notice>, Vec<&Notice>) =
        page.notices.iter().partition(|notice| is_planned(notice));
    json!({
        "page": about(page),
        "status": overall(page),
        "components": page.services.iter().enumerate()
            .map(|(index, service)| component(page, index, service))
            .collect::<Vec<_>>(),
        // Like Statuspage, only those that are not over: tools take each one for current.
        "incidents": page.incidents.iter()
            .filter(|incident| incident.ended_at.is_none())
            .map(|incident| ongoing(page, incident))
            .collect::<Vec<_>>(),
        "scheduled_maintenances": planned.into_iter()
            .map(|notice| maintenance(page, notice, now))
            .collect::<Vec<_>>(),
        // Ours. What else the owner tells visitors has no place in that format, and it would be
        // wrong to call it an incident.
        "notices": notices.into_iter()
            .map(|notice| json!({
                "id": notice.id,
                "text": notice.text,
                "starts_at": rfc3339(notice.starts_at),
                "ends_at": notice.ends_at.map(rfc3339),
                "created_at": rfc3339(notice.created_at),
            }))
            .collect::<Vec<_>>(),
    })
    .to_string()
}

fn about(page: &Page) -> Value {
    json!({
        "id": page.project.id,
        "name": page.project.name,
        "url": page.url,
        "time_zone": "Etc/UTC",
        // The last check, not now: when checks stop, this stops too.
        "updated_at": page.checked_at.map(rfc3339),
    })
}

fn overall(page: &Page) -> Value {
    let (status, description) = headline(&page.services);
    let every = page
        .services
        .iter()
        .all(|service| service.current() == Status::Down);
    let indicator = match status {
        Status::Up => "none",
        Status::Degraded => "minor",
        Status::Down if every => "critical",
        Status::Down => "major",
        // Not in that format, but "none" would say that all is well.
        Status::Unknown => "unknown",
    };
    json!({ "indicator": indicator, "description": description })
}

fn component(page: &Page, index: usize, service: &Service) -> Value {
    let status = match service.current() {
        Status::Up => "operational",
        Status::Degraded => "degraded_performance",
        Status::Down => "major_outage",
        // Not in that format either.
        Status::Unknown => "unknown",
    };
    json!({
        "id": service.id,
        "page_id": page.project.id,
        "name": service.name,
        "status": status,
        "description": null,
        "position": index + 1,
        "created_at": rfc3339(service.created_at),
        "updated_at": rfc3339(service.changed_at),
        "start_date": null,
        "group_id": null,
        "group": false,
        "showcase": false,
        "only_show_if_degraded": false,
    })
}

fn ongoing(page: &Page, incident: &Incident) -> Value {
    // The same as in the feed: SQLite may give the number of a deleted incident to the next one.
    let id = format!("{}-{}", incident.id, incident.started_at);
    let started = rfc3339(incident.started_at);
    let name = format!("{} {}", incident.name, verb(incident));
    let impact = match incident.status {
        Status::Down => "major",
        _ => "minor",
    };
    let components: Vec<Value> = page
        .services
        .iter()
        .enumerate()
        .filter(|(_, service)| service.id == incident.service_id)
        .map(|(index, service)| component(page, index, service))
        .collect();
    json!({
        "id": id,
        "page_id": page.project.id,
        "name": name,
        "status": "investigating",
        "impact": impact,
        "shortlink": page.url,
        "created_at": started,
        "started_at": started,
        "updated_at": started,
        "monitoring_at": null,
        "resolved_at": null,
        "components": components,
        "incident_updates": [update(&id, "investigating", &name, &started)],
    })
}

/// A notice that was written before what it is about. Any other is word on something, or news.
fn is_planned(notice: &Notice) -> bool {
    notice.starts_at > notice.created_at
}

fn maintenance(page: &Page, notice: &Notice, now: i64) -> Value {
    let start = rfc3339(notice.starts_at);
    let (status, started) = if notice.starts_at > now {
        ("scheduled", None)
    } else {
        ("in_progress", Some(&start))
    };
    let created = rfc3339(notice.created_at);
    json!({
        "id": notice.id,
        "page_id": page.project.id,
        "name": notice.title(),
        "status": status,
        "impact": "none",
        "shortlink": page.url,
        "created_at": created,
        "started_at": started,
        "updated_at": created,
        "monitoring_at": null,
        "resolved_at": null,
        "scheduled_for": start,
        "scheduled_until": notice.ends_at.map(rfc3339),
        // A notice does not say which services it is about.
        "components": [],
        "incident_updates": [update(&notice.id, status, &notice.text, &created)],
    })
}

/// Vane has one word on each thing, so its number is that of the thing itself.
fn update(id: &str, status: &str, body: &str, at: &str) -> Value {
    json!({
        "id": id,
        "incident_id": id,
        "status": status,
        "body": body,
        "created_at": at,
        "updated_at": at,
        "display_at": at,
        "affected_components": null,
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::model::Project;
    use crate::page::status_page;

    const NOW: i64 = 1_798_034_400; // Dec 23, 2026, 14:00 UTC

    fn service(name: &str, status: Status) -> Service {
        Service {
            id: name.into(),
            name: name.into(),
            manual: None,
            status,
            created_at: NOW - 86_400,
            changed_at: NOW - 60,
        }
    }

    fn page(services: Vec<Service>) -> Page {
        Page {
            url: "https://vane.dev/s/acme".into(),
            project: Project {
                id: "p".into(),
                name: "Acme \"& co\"".into(),
                description: None,
                link: None,
                design: None,
                logo_at: None,
            },
            services,
            days: vec![],
            incidents: vec![],
            notices: vec![],
            checked_at: Some(NOW),
        }
    }

    fn read(json: &str) -> Value {
        serde_json::from_str(json).unwrap()
    }

    #[test]
    fn says_the_same_as_the_page() {
        use Status::{Degraded, Down, Unknown, Up};
        for (statuses, indicator, first) in [
            (vec![Up, Up], "none", "operational"),
            (vec![Degraded, Up], "minor", "degraded_performance"),
            (vec![Down, Up], "major", "major_outage"),
            (vec![Down, Down], "critical", "major_outage"),
            (vec![Unknown], "unknown", "unknown"),
        ] {
            let services = statuses.into_iter().map(|status| service("a", status));
            let page = page(services.collect());
            let json = read(&summary(&page, NOW));
            assert_eq!(json["status"]["indicator"], indicator);
            assert_eq!(json["components"][0]["status"], first);
            let said = json["status"]["description"].as_str().unwrap();
            assert!(status_page(&page, NOW).contains(&format!("sp-say\">{said}</h1>")));
            let short = read(&status(&page));
            assert_eq!(short["status"], json["status"]);
            assert_eq!(short["page"], json["page"]);
        }
        assert_eq!(
            read(&summary(&page(vec![]), NOW))["status"]["indicator"],
            "unknown"
        );
    }

    #[test]
    fn a_status_set_by_hand_wins() {
        let mut page = page(vec![service("API", Status::Down)]);
        page.services[0].manual = Some(Status::Up);
        let json = read(&summary(&page, NOW));
        assert_eq!(json["status"]["indicator"], "none");
        assert_eq!(json["components"][0]["status"], "operational");
    }

    #[test]
    fn its_time_is_that_of_the_last_check() {
        let mut page = page(vec![service("API", Status::Up)]);
        page.checked_at = Some(NOW - 7200);
        let json = read(&summary(&page, NOW));
        assert_eq!(json["page"]["updated_at"], "2026-12-23T12:00:00Z");
        page.checked_at = None;
        assert_eq!(read(&status(&page))["page"]["updated_at"], Value::Null);
    }

    #[test]
    fn only_what_is_still_wrong_is_an_incident() {
        let mut page = page(vec![
            service("Web", Status::Up),
            service("API", Status::Down),
        ]);
        let incident = |id, ended_at| Incident {
            id,
            service_id: "API".into(),
            name: "API".into(),
            status: Status::Down,
            started_at: NOW - 3600 * id,
            ended_at,
        };
        page.incidents = vec![incident(1, None), incident(2, Some(NOW - 7000))];
        let json = read(&summary(&page, NOW));
        let incidents = json["incidents"].as_array().unwrap();
        assert_eq!(incidents.len(), 1);
        assert_eq!(incidents[0]["name"], "API is down");
        assert_eq!(incidents[0]["impact"], "major");
        assert_eq!(incidents[0]["started_at"], "2026-12-23T13:00:00Z");
        assert_eq!(incidents[0]["components"][0], json["components"][1]);
        assert_eq!(incidents[0]["incident_updates"][0]["body"], "API is down");
    }

    #[test]
    fn a_notice_about_later_is_maintenance() {
        let mut page = page(vec![service("API", Status::Up)]);
        let notice = |id: &str, starts_at, created_at| Notice {
            id: id.into(),
            text: format!("{id}\n\"More\""),
            starts_at,
            ends_at: Some(NOW + 7200),
            created_at,
        };
        page.notices = vec![
            notice("begun", NOW - 60, NOW - 3600),
            notice("word", NOW - 60, NOW - 60),
            notice("later", NOW + 3600, NOW),
        ];
        let json = read(&summary(&page, NOW));
        let planned = json["scheduled_maintenances"].as_array().unwrap();
        assert_eq!(planned.len(), 2);
        assert_eq!(planned[0]["status"], "in_progress");
        assert_eq!(planned[1]["status"], "scheduled");
        assert_eq!(planned[0]["started_at"], "2026-12-23T13:59:00Z");
        assert_eq!(planned[1]["started_at"], Value::Null);
        assert_eq!(planned[1]["name"], "later");
        assert_eq!(planned[1]["scheduled_for"], "2026-12-23T15:00:00Z");
        assert_eq!(planned[1]["scheduled_until"], "2026-12-23T16:00:00Z");
        assert_eq!(planned[1]["incident_updates"][0]["body"], "later\n\"More\"");
        assert_eq!(json["notices"].as_array().unwrap().len(), 1);
        assert_eq!(json["notices"][0]["text"], "word\n\"More\"");
        assert_eq!(json["status"]["indicator"], "none");
    }

    #[test]
    fn nothing_to_say_is_an_empty_list() {
        let json = read(&summary(&page(vec![]), NOW));
        for list in [
            "components",
            "incidents",
            "scheduled_maintenances",
            "notices",
        ] {
            assert_eq!(json[list], json!([]), "{list}");
        }
        assert_eq!(json["page"]["name"], "Acme \"& co\"");
    }
}
