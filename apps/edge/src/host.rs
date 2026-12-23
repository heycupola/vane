/// Which status page a request is for.
#[derive(Debug, PartialEq, Eq)]
pub enum Target {
    /// `<root domain>/s/<slug>`
    Slug(String),
    /// A domain someone connected to their project.
    Domain(String),
}

/// `root` may carry a port, as it does in development.
pub fn resolve(host: &str, path: &str, root: &str) -> Option<Target> {
    let host = host.trim_end_matches('.').to_ascii_lowercase();
    if host == root {
        let slug = path.strip_prefix("/s/")?;
        let slug = slug.strip_suffix('/').unwrap_or(slug).to_ascii_lowercase();
        let valid = !slug.is_empty()
            && slug
                .bytes()
                .all(|byte| byte.is_ascii_alphanumeric() || byte == b'-');
        return valid.then_some(Target::Slug(slug));
    }
    let name = host.split(':').next().unwrap_or_default();
    (path == "/" && name.contains('.')).then(|| Target::Domain(name.to_owned()))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn slugs_live_under_a_path_of_the_root_domain() {
        for (host, path, root) in [
            ("Vane.dev", "/s/acme", "vane.dev"),
            ("vane.dev", "/s/Acme/", "vane.dev"),
            ("localhost:8787", "/s/acme", "localhost:8787"),
        ] {
            assert_eq!(resolve(host, path, root), Some(Target::Slug("acme".into())));
        }
    }

    #[test]
    fn everything_else_is_a_custom_domain() {
        assert_eq!(
            resolve("status.acme.com", "/", "vane.dev"),
            Some(Target::Domain("status.acme.com".into()))
        );
        // Ends with the same letters, but is not ours.
        assert_eq!(
            resolve("notvane.dev", "/", "vane.dev"),
            Some(Target::Domain("notvane.dev".into()))
        );
    }

    #[test]
    fn no_page_anywhere_else() {
        for path in ["/", "/s/", "/s/a/b", "/s/a%20b", "/acme"] {
            assert_eq!(resolve("vane.dev", path, "vane.dev"), None);
        }
        assert_eq!(resolve("status.acme.com", "/s/acme", "vane.dev"), None);
        assert_eq!(resolve("localhost", "/", "vane.dev"), None);
    }
}
