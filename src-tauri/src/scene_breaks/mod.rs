//! Scene breaks: the ornaments that separate two scenes of a chapter.
//!
//! The drawings are a catalogue shared with the interface,
//! `src/features/Scene Breaks/designs.json`, built by `tools/scene-breaks`.
//! A document only stores the id of the design (`Block::Divider`), and the
//! project remembers the one that new breaks use.

use std::sync::OnceLock;

use serde::Deserialize;

use crate::artwork::Drawing;

/// The plain line: what a break without a design looks like.
pub const BASIC: &str = "line";

/// What stands for a break where pictures are not wanted.
pub const TEXT: &str = "* * *";

#[derive(Debug, Deserialize)]
struct Catalogue {
    designs: Vec<Drawing>,
}

/// Every design, in gallery order.
pub fn all() -> &'static [Drawing] {
    static CATALOGUE: OnceLock<Catalogue> = OnceLock::new();
    &CATALOGUE
        .get_or_init(|| {
            serde_json::from_str(include_str!("../../../src/features/Scene Breaks/designs.json"))
                .expect("designs.json is built with the application")
        })
        .designs
}

/// The design with this id. An unknown id (a file from a newer version) or an
/// empty one is the basic line.
pub fn find(id: &str) -> &'static Drawing {
    let all = all();
    all.iter().find(|d| d.id == id).unwrap_or(&all[0])
}

/// The id as it is stored: empty for the basic line and for unknown designs.
pub fn normalize(id: &str) -> String {
    match find(id).id.as_str() {
        BASIC => String::new(),
        known => known.to_string(),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn ids_are_unique() {
        let mut ids: Vec<&str> = all().iter().map(|d| d.id.as_str()).collect();
        assert!(ids.len() > 150);
        assert_eq!(ids[0], BASIC);
        ids.sort_unstable();
        ids.dedup();
        assert_eq!(ids.len(), all().len());
    }

    #[test]
    fn unknown_designs_are_the_basic_line() {
        assert_eq!(find("not-a-design").id, BASIC);
        assert_eq!(normalize("not-a-design"), "");
        assert_eq!(normalize(BASIC), "");
        assert_eq!(normalize("hedera"), "hedera");
    }
}
