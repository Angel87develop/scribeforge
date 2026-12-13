//! The relationships between the characters of the story, or between its
//! places, and the map that shows each of them.
//!
//! A relationship is kept in the sheet of the one it starts from, so the
//! sheet and the map always say the same. The map itself (`map`) only adds
//! where each thing is and what else the user pinned to it.

pub mod map;

use std::collections::{HashMap, HashSet};

use serde::{Deserialize, Serialize};
use uuid::Uuid;

use crate::characters::{self, colors};
use crate::places;
use crate::project::document::{Document, SheetRelation};
use crate::project::model::Project;

/// What a map is about. Only two of the same can be related.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum About {
    Characters,
    Places,
}

impl About {
    /// The sheets that are on the map.
    fn sheets(self, project: &Project) -> Vec<&Document> {
        match self {
            Self::Characters => characters::sheets(project),
            Self::Places => places::sheets(project),
        }
    }
}

/// A relationship between two characters or two places, seen from outside
/// their sheets.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Relationship {
    pub id: Uuid,
    pub from: Uuid,
    pub to: Uuid,
    /// What `from` is to `to`: "mother", "capital of".
    #[serde(default)]
    pub label: String,
    /// What `to` is to `from`, when it is something else: "daughter".
    #[serde(default)]
    pub back: String,
    /// It goes both ways.
    #[serde(default)]
    pub mutual: bool,
    /// Family, love, route, border… Decides the colour.
    #[serde(default)]
    pub kind: String,
    /// CSS hex colour; empty for the one of its kind.
    #[serde(default)]
    pub color: String,
    /// "solid" or "dotted"; empty for dashes.
    #[serde(default)]
    pub line: String,
    #[serde(default)]
    pub note: String,
}

impl Relationship {
    fn new(from: Uuid, id: Uuid, r: &SheetRelation) -> Self {
        Self {
            id,
            from,
            to: r.target,
            label: r.label.clone(),
            back: r.back.clone(),
            mutual: r.mutual,
            kind: r.kind.clone(),
            color: r.color.clone(),
            line: r.line.clone(),
            note: r.note.clone(),
        }
    }

    fn in_sheet(&self) -> SheetRelation {
        SheetRelation {
            id: self.id,
            target: self.to,
            label: self.label.trim().to_string(),
            back: self.back.trim().to_string(),
            mutual: self.mutual,
            kind: self.kind.clone(),
            color: if colors::is_hex(&self.color) { self.color.to_lowercase() } else { String::new() },
            line: self.line.clone(),
            note: self.note.clone(),
        }
    }
}

/// The relationships of one sheet with their ids. Those written in the sheet
/// have none until the map is saved: theirs comes from the two sheets and the
/// position among the ones they share, so it is always the same.
fn identified(owner: Uuid, relations: &[SheetRelation]) -> Vec<(Uuid, &SheetRelation)> {
    let mut seen: HashMap<Uuid, u128> = HashMap::new();
    relations
        .iter()
        .map(|r| {
            let n = seen.entry(r.target).or_default();
            *n += 1;
            let id = if r.id.is_nil() {
                Uuid::from_u128(owner.as_u128() ^ r.target.as_u128().rotate_left(1) ^ *n)
            } else {
                r.id
            };
            (id, r)
        })
        .collect()
}

/// Every relationship between two characters, or two places, outside the
/// Trash.
pub fn list(project: &Project, about: About) -> Vec<Relationship> {
    let sheets = about.sheets(project);
    let cast: HashSet<Uuid> = sheets.iter().map(|d| d.id).collect();
    let mut used = HashSet::new();
    sheets
        .iter()
        .filter_map(|d| Some((d.id, d.sheet.as_ref()?)))
        .flat_map(|(owner, sheet)| {
            identified(owner, &sheet.relations)
                .into_iter()
                .filter(move |(_, r)| r.target != owner)
                .map(move |(id, r)| Relationship::new(owner, id, r))
        })
        .filter(|r| cast.contains(&r.to) && used.insert(r.id))
        .collect()
}

/// Make `relationships` the ones there are between characters, or between
/// places. What a sheet says about anything else (scenes, the other kind,
/// what is in the Trash) stays as it is, and a sheet that says the same
/// already is not touched.
pub fn replace(project: &mut Project, about: About, relationships: &[Relationship]) {
    let cast: HashSet<Uuid> = about.sheets(project).iter().map(|d| d.id).collect();
    let before = list(project, about);
    for owner in &cast {
        let mine = |all: &[Relationship]| -> Vec<SheetRelation> {
            all.iter()
                .filter(|r| r.from == *owner && r.to != *owner && cast.contains(&r.to))
                .map(Relationship::in_sheet)
                .collect()
        };
        let wanted = mine(relationships);
        if wanted == mine(&before) {
            continue;
        }
        let Some(doc) = project.get_mut(*owner) else { continue };
        let Some(sheet) = doc.sheet.as_mut() else { continue };

        // Each one keeps its place in the sheet; the new ones go last.
        let mut left: HashMap<Uuid, SheetRelation> = wanted.iter().map(|r| (r.id, r.clone())).collect();
        let mut next: Vec<SheetRelation> = identified(*owner, &sheet.relations)
            .into_iter()
            .filter_map(|(id, r)| if cast.contains(&r.target) { left.remove(&id) } else { Some(r.clone()) })
            .collect();
        next.extend(wanted.into_iter().filter(|r| left.remove(&r.id).is_some()));
        sheet.relations = next;
        doc.touch();
    }
}
