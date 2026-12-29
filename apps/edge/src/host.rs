/// Whose status page a request is for.
#[derive(Debug, PartialEq, Eq)]
pub enum Target {
    /// `<root domain>/s/<slug>`
    Slug(String),
    /// A domain someone connected to their project.
    Domain(String),
}

/// What of it was asked for.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum View {
    Page,
    Feed,
    Badge,
    Summary,
    Status,
}

/// Where each is, after the address of the page. The JSON is where Statuspage has its own, so
/// that whatever reads those can read ours.
const VIEWS: [(&str, View); 4] = [
    ("/feed.xml", View::Feed),
    ("/badge.svg", View::Badge),
    ("/api/v2/summary.json", View::Summary),
    ("/api/v2/status.json", View::Status),
];

impl Target {
    /// A project's own domain, once it has one that works.
    pub fn of(domain: &Option<String>, slug: &str) -> Self {
        match domain {
            Some(domain) => Target::Domain(domain.clone()),
            None => Target::Slug(slug.to_owned()),
        }
    }

    /// Where the page is, without a slash at the end.
    pub fn url(&self, root: &str) -> String {
        match self {
            Target::Slug(slug) => {
                let scheme = if root.starts_with("localhost") {
                    "http"
                } else {
                    "https"
                };
                format!("{scheme}://{root}/s/{slug}")
            }
            Target::Domain(domain) => format!("https://{domain}"),
        }
    }
}

/// `root` may carry a port, as it does in development.
pub fn resolve(host: &str, path: &str, root: &str) -> Option<(Target, View)> {
    let host = host.trim_end_matches('.').to_ascii_lowercase();
    let (page, view) = VIEWS
        .iter()
        .find_map(|(end, view)| Some((path.strip_suffix(end)?, *view)))
        .unwrap_or((path.strip_suffix('/').unwrap_or(path), View::Page));
    if host == root {
        let slug = page.strip_prefix("/s/")?.to_ascii_lowercase();
        let valid = !slug.is_empty()
            && slug
                .bytes()
                .all(|byte| byte.is_ascii_alphanumeric() || byte == b'-');
        return valid.then_some((Target::Slug(slug), view));
    }
    let name = host.split(':').next().unwrap_or_default();
    (page.is_empty() && name.contains('.')).then(|| (Target::Domain(name.to_owned()), view))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn slugs_live_under_a_path_of_the_root_domain() {
        for (host, path, root, view) in [
            ("Vane.dev", "/s/acme", "vane.dev", View::Page),
            ("vane.dev", "/s/Acme/", "vane.dev", View::Page),
            ("localhost:8787", "/s/acme", "localhost:8787", View::Page),
            ("vane.dev", "/s/acme/feed.xml", "vane.dev", View::Feed),
            ("vane.dev", "/s/acme/badge.svg", "vane.dev", View::Badge),
            (
                "vane.dev",
                "/s/acme/api/v2/summary.json",
                "vane.dev",
                View::Summary,
            ),
            (
                "vane.dev",
                "/s/acme/api/v2/status.json",
                "vane.dev",
                View::Status,
            ),
        ] {
            assert_eq!(
                resolve(host, path, root),
                Some((Target::Slug("acme".into()), view))
            );
        }
    }

    #[test]
    fn everything_else_is_a_custom_domain() {
        for (path, view) in [
            ("/", View::Page),
            ("/feed.xml", View::Feed),
            ("/badge.svg", View::Badge),
            ("/api/v2/summary.json", View::Summary),
            ("/api/v2/status.json", View::Status),
        ] {
            assert_eq!(
                resolve("status.acme.com", path, "vane.dev"),
                Some((Target::Domain("status.acme.com".into()), view))
            );
        }
        // Ends with the same letters, but is not ours.
        assert_eq!(
            resolve("notvane.dev", "/", "vane.dev"),
            Some((Target::Domain("notvane.dev".into()), View::Page))
        );
    }

    #[test]
    fn no_page_anywhere_else() {
        for path in [
            "/",
            "/s/",
            "/s/a/b",
            "/s/a%20b",
            "/acme",
            "/feed.xml",
            "/s/feed.xml",
            "/s/a/b/feed.xml",
            "/api/v2/summary.json",
            "/s/api/v2/summary.json",
            "/s/acme/api/v2/",
            "/s/acme/api/v2/incidents.json",
            "/s/acme/summary.json",
        ] {
            assert_eq!(resolve("vane.dev", path, "vane.dev"), None, "{path}");
        }
        assert_eq!(resolve("status.acme.com", "/s/acme", "vane.dev"), None);
        assert_eq!(
            resolve("status.acme.com", "/s/acme/feed.xml", "vane.dev"),
            None
        );
        assert_eq!(resolve("localhost", "/", "vane.dev"), None);
    }

    #[test]
    fn a_page_knows_its_address() {
        let slug = Target::Slug("acme".into());
        assert_eq!(slug.url("vane.dev"), "https://vane.dev/s/acme");
        assert_eq!(slug.url("localhost:8787"), "http://localhost:8787/s/acme");
        assert_eq!(
            Target::Domain("status.acme.com".into()).url("vane.dev"),
            "https://status.acme.com"
        );
    }
}
