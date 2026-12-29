//! The designs a status page can wear instead of the one it starts with. Each is a stylesheet in
//! packages/ui that only sets tokens, and a page carries the one its project chose.

pub struct Design {
    pub key: &'static str,
    pub css: &'static str,
}

macro_rules! designs {
    ($($key:literal),* $(,)?) => {
        &[$(Design {
            key: $key,
            css: include_str!(concat!("../../../packages/ui/src/styles/designs/", $key, ".css")),
        }),*]
    };
}

/// Keep in step with `DESIGNS` in packages/db.
pub const DESIGNS: &[Design] = designs![
    "daybreak",
    "morning",
    "afterglow",
    "blue-hour",
    "polar",
    "lagoon",
    "harbour",
    "alpine",
    "vardar",
    "pearl",
    "midnight",
    "aurora",
    "stratosphere",
    "noctilucent",
    "radar",
    "blueprint",
    "isobar",
    "almanac",
    "field",
    "bare",
];

/// The design a project chose. A name we do not know is the first design, like none at all.
pub fn find(key: Option<&str>) -> Option<&'static Design> {
    let key = key?;
    DESIGNS.iter().find(|design| design.key == key)
}

impl Design {
    /// The top of one of its skies by day and after dark, for the browser's own frame. A design
    /// says it in `--<sky>-top`: once if it looks the same at any hour, and again for the dark.
    pub fn top(&self, sky: &str) -> Option<(&'static str, &'static str)> {
        let token = format!("--{sky}-top:");
        let mut colours = self.css.match_indices(&token).filter_map(|(at, _)| {
            let value = self.css[at + token.len()..].split(';').next()?.trim();
            let hex = value.strip_prefix('#')?;
            (matches!(hex.len(), 3 | 6) && hex.bytes().all(|byte| byte.is_ascii_hexdigit()))
                .then_some(value)
        });
        let day = colours.next()?;
        Some((day, colours.last().unwrap_or(day)))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn every_stylesheet_is_a_design() {
        let folder = concat!(
            env!("CARGO_MANIFEST_DIR"),
            "/../../packages/ui/src/styles/designs"
        );
        let mut files: Vec<String> = std::fs::read_dir(folder)
            .unwrap()
            .map(|entry| entry.unwrap().file_name().into_string().unwrap())
            .collect();
        files.sort();
        let mut listed: Vec<String> = DESIGNS
            .iter()
            .map(|design| format!("{}.css", design.key))
            .collect();
        listed.sort();
        assert_eq!(files, listed);
    }

    #[test]
    fn a_design_only_sets_tokens_for_itself() {
        for design in DESIGNS {
            let Design { key, css } = design;
            assert_eq!(find(Some(key)).map(|found| found.key), Some(*key));
            assert!(
                css.contains(&format!("[data-design=\"{key}\"]")),
                "{key} is not named in its own stylesheet"
            );
            // It has no pictures of its own, so there is nothing to serve for it.
            assert!(!css.contains("url("), "{key} names a file");
            assert!(!css.contains("</"), "{key} could close the style element");
            assert!(
                design.top("clear").is_some(),
                "{key} does not say --clear-top"
            );
        }
        assert!(find(None).is_none());
        assert!(find(Some("meridian")).is_none());
    }

    #[test]
    fn reads_the_top_of_a_sky_by_day_and_after_dark() {
        let design = |css| Design { key: "test", css };
        let both =
            design("a { --clear-top: #aebdee; } @media (dark) { a { --clear-top: #070b22; } }");
        assert_eq!(both.top("clear"), Some(("#aebdee", "#070b22")));
        assert_eq!(both.top("storm"), None);
        let night = design(
            "a { --clear-top: #02040c;\n --clear: linear-gradient(var(--clear-top), #000); }",
        );
        assert_eq!(night.top("clear"), Some(("#02040c", "#02040c")));
        assert_eq!(design("a { --clear-top: red; }").top("clear"), None);
    }
}
