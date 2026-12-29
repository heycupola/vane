use serde::{Deserialize, Serialize};

use crate::host::Target;

/// Days shown on a status page. Keep in step with `HISTORY_DAYS` in packages/db.
pub const HISTORY_DAYS: i64 = 90;

#[derive(Clone, Copy, Debug, Deserialize, PartialEq, Eq, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum Status {
    Up,
    Degraded,
    Down,
    Unknown,
}

impl Status {
    pub fn as_str(self) -> &'static str {
        match self {
            Status::Up => "up",
            Status::Degraded => "degraded",
            Status::Down => "down",
            Status::Unknown => "unknown",
        }
    }

    pub fn label(self) -> &'static str {
        match self {
            Status::Up => "Operational",
            Status::Degraded => "Degraded",
            Status::Down => "Down",
            Status::Unknown => "Not checked yet",
        }
    }
}

#[derive(Debug, Deserialize)]
pub struct Project {
    pub id: String,
    pub name: String,
    pub description: Option<String>,
    pub link: Option<String>,
    pub design: Option<String>,
    /// When its picture was last set, if it has one.
    pub logo_at: Option<i64>,
}

/// A project's picture, as the dashboard stored it, and when.
#[derive(Deserialize)]
pub struct Logo {
    #[serde(rename = "type")]
    pub kind: String,
    pub image: Vec<u8>,
    pub logo_at: Option<i64>,
}

#[derive(Debug, Deserialize)]
pub struct Service {
    pub id: String,
    pub name: String,
    #[serde(rename = "override")]
    pub manual: Option<Status>,
    pub status: Status,
    pub created_at: i64,
    /// When its status last changed, as far back as its incidents go.
    pub changed_at: i64,
}

impl Service {
    /// A status set by hand wins over the last check.
    pub fn current(&self) -> Status {
        self.manual.unwrap_or(self.status)
    }
}

#[derive(Debug, Deserialize)]
pub struct Day {
    pub service_id: String,
    pub day: i64,
    pub up: u32,
    pub degraded: u32,
    pub down: u32,
}

impl Day {
    pub fn total(&self) -> u32 {
        self.up + self.degraded + self.down
    }

    /// A day leans if anything went wrong, and falls once 5% of its checks failed.
    pub fn status(&self) -> Status {
        let total = self.total();
        if total == 0 {
            Status::Unknown
        } else if self.down * 20 >= total {
            Status::Down
        } else if self.down + self.degraded > 0 {
            Status::Degraded
        } else {
            Status::Up
        }
    }
}

#[derive(Debug, Deserialize)]
pub struct Incident {
    pub id: i64,
    pub service_id: String,
    pub name: String,
    pub status: Status,
    pub started_at: i64,
    pub ended_at: Option<i64>,
}

/// What the owner tells visitors, from `starts_at` until `ends_at` or until it is removed.
#[derive(Debug, Deserialize)]
pub struct Notice {
    pub id: String,
    pub text: String,
    pub starts_at: i64,
    pub ends_at: Option<i64>,
    pub created_at: i64,
}

/// How much of a notice goes in its title.
const TITLE: usize = 80;

impl Notice {
    /// Its first line, cut short.
    pub fn title(&self) -> String {
        let line = self.text.lines().next().unwrap_or_default();
        let mut title: String = line.chars().take(TITLE).collect();
        if title.len() < line.len() {
            title.push('…');
        }
        title
    }
}

/// A project that had news, and who hears about it.
#[derive(Debug, Deserialize)]
pub struct Receiver {
    pub id: String,
    pub name: String,
    pub slug: String,
    /// Its own domain, once that works.
    pub domain: Option<String>,
    pub alert_url: Option<String>,
    /// Whether its owner wants an email too.
    pub alert_email: u8,
}

impl Receiver {
    pub fn target(&self) -> Target {
        Target::of(&self.domain, &self.slug)
    }
}

/// A project and where its status page is.
#[derive(Debug, Deserialize)]
pub struct Home {
    pub name: String,
    pub slug: String,
    pub domain: Option<String>,
}

impl Home {
    pub fn target(&self) -> Target {
        Target::of(&self.domain, &self.slug)
    }
}

#[derive(Debug)]
pub struct Page {
    /// Where it was asked for, without a slash at the end.
    pub url: String,
    pub project: Project,
    pub services: Vec<Service>,
    pub days: Vec<Day>,
    pub incidents: Vec<Incident>,
    /// Those that are not over, the earliest first.
    pub notices: Vec<Notice>,
    pub checked_at: Option<i64>,
}
