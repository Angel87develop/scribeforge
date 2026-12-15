//! The characters of the story.
//!
//! A character *is* a document with a character sheet: its name is the
//! document's title, and `Document::character` adds what the Characters panel
//! and the editor need (colour, other names, portrait). Nothing is listed
//! twice, and sheets made before this existed show up by themselves.
//!
//! - `names`: which names belong to whom, and finding them in a text.
//! - `colors`: the colour of each character, chosen when the user has not.

pub mod colors;
pub mod names;

use std::collections::HashMap;

use serde::Serialize;
use uuid::Uuid;

use crate::project::document::{Document, DocumentKind, Portrait};
use crate::project::model::Project;

/// Sheet kind of the documents that are characters.
pub const CHARACTER_SHEET: &str = "character";

#[derive(Debug, Clone, Serialize)]
pub struct CharacterDto {
    /// The sheet document.
    pub id: Uuid,
    pub name: String,
    /// Effective colour, CSS hex.
    pub color: String,
    /// Other names, stored or suggested from the name.
    pub aliases: Vec<String>,
    /// Every name that counts as this character in the text. A name two
    /// characters could claim is left out of one or both.
    pub names: Vec<String>,
    pub portrait: Option<Portrait>,
    /// Part in the story; empty for none.
    pub role: String,
    /// The number in the "Age" field of the sheet, if there is one.
    pub age: Option<u32>,
    /// Times the character is named in the manuscript.
    pub total: u32,
    /// The same, for each document that names the character.
    pub by_document: HashMap<Uuid, u32>,
}

pub fn is_character(d: &Document) -> bool {
    d.sheet.as_ref().is_some_and(|s| s.kind == CHARACTER_SHEET)
}

/// Character sheets outside the Trash, oldest first. The order is what makes
/// automatic colours and disputed names stable: a new character never takes
/// anything from an older one.
pub fn sheets(project: &Project) -> Vec<&Document> {
    project.sheets(Some(CHARACTER_SHEET))
}

fn colors_of(sheets: &[&Document]) -> Vec<String> {
    colors::assign(sheets.iter().map(|d| d.character.as_ref().map_or("", |c| c.color.as_str())))
}

/// The colour of each character.
pub fn colors(project: &Project) -> Vec<(Uuid, String)> {
    let sheets = sheets(project);
    sheets.iter().map(|d| d.id).zip(colors_of(&sheets)).collect()
}

/// Every character with its colour, names and how often the story names it.
pub fn list(project: &Project) -> Vec<CharacterDto> {
    let sheets = sheets(project);
    let colors = colors_of(&sheets);
    let names = names::claim(&sheets);
    let mut counts: Vec<HashMap<Uuid, u32>> = vec![HashMap::new(); sheets.len()];

    if let Some(finder) = names::Finder::new(&names) {
        for doc in story_documents(project) {
            for (character, n) in finder.count(&doc.content.plain_text()) {
                counts[character].insert(doc.id, n);
            }
        }
    }

    sheets
        .iter()
        .zip(colors)
        .zip(names)
        .zip(counts)
        .map(|(((d, color), names), by_document)| {
            let profile = d.character.clone().unwrap_or_default();
            CharacterDto {
                id: d.id,
                name: d.title.clone(),
                color,
                aliases: names::aliases_of(d),
                names,
                portrait: profile.portrait,
                role: profile.role,
                age: age_of(d),
                total: by_document.values().sum(),
                by_document,
            }
        })
        .collect()
}

/// The first number written in the field for the age, whose name is the one the
/// sheet was given in either language of the interface.
fn age_of(d: &Document) -> Option<u32> {
    let field = d.sheet.as_ref()?.fields.iter().find(|f| {
        let label = f.label.trim().to_lowercase();
        label == "age" || label == "edad"
    })?;
    let digits: String = field.value.chars().skip_while(|c| !c.is_ascii_digit()).take_while(char::is_ascii_digit).collect();
    digits.parse().ok()
}

/// The documents that tell the story: everything under the Manuscript,
/// except sheets kept there (a character's own sheet is not an appearance).
fn story_documents(project: &Project) -> Vec<&Document> {
    let Some(draft) = project.root_id(DocumentKind::DraftRoot) else {
        return Vec::new();
    };
    project
        .subtree_ids(draft)
        .into_iter()
        .filter_map(|id| project.get(id))
        .filter(|d| d.sheet.is_none() && !d.content.is_empty())
        .collect()
}

/// Store the colour a character has now, so it keeps it when others come and
/// go. Does nothing when the user already chose one.
pub fn fix_color(project: &mut Project, id: Uuid) {
    let color = {
        let sheets = sheets(project);
        let Some(i) = sheets.iter().position(|d| d.id == id) else { return };
        colors_of(&sheets).swap_remove(i)
    };
    if let Some(d) = project.get_mut(id) {
        let profile = d.character.get_or_insert_with(Default::default);
        if profile.color.is_empty() {
            profile.color = color;
        }
    }
}
