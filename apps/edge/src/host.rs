/// Which status page a request is for.
#[derive(Debug, PartialEq, Eq)]
pub enum Target {
    /// `<slug>.<root domain>`
    Slug(String),
    /// A domain someone connected to their project.
    Domain(String),
}

/// `root` may carry a port, as it does in development.
pub fn resolve(host: &str, root: &str) -> Option<Target> {
    let host = host.trim_end_matches('.').to_ascii_lowercase();
    if host == root {
        return None;
    }
    if let Some(slug) = host
        .strip_suffix(root)
        .and_then(|rest| rest.strip_suffix('.'))
    {
        return (!slug.contains('.')).then(|| Target::Slug(slug.to_owned()));
    }
    let name = host.split(':').next().unwrap_or_default();
    name.contains('.').then(|| Target::Domain(name.to_owned()))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn slugs_live_under_the_root_domain() {
        assert_eq!(
            resolve("Acme.vane.dev", "vane.dev"),
            Some(Target::Slug("acme".into()))
        );
        assert_eq!(
            resolve("acme.localhost:8787", "localhost:8787"),
            Some(Target::Slug("acme".into()))
        );
    }

    #[test]
    fn everything_else_is_a_custom_domain() {
        assert_eq!(
            resolve("status.acme.com", "vane.dev"),
            Some(Target::Domain("status.acme.com".into()))
        );
        // Ends with the same letters, but is not a subdomain.
        assert_eq!(
            resolve("notvane.dev", "vane.dev"),
            Some(Target::Domain("notvane.dev".into()))
        );
    }

    #[test]
    fn no_page_for_the_root_or_nested_names() {
        assert_eq!(resolve("vane.dev", "vane.dev"), None);
        assert_eq!(resolve("a.b.vane.dev", "vane.dev"), None);
        assert_eq!(resolve("localhost", "vane.dev"), None);
    }
}
