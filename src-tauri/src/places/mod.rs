//! The places of the story.
//!
//! A place *is* a document with a place sheet, as a character is one with a
//! character sheet: its name is the document's title, and `Document::place`
//! adds what the map of places needs (colour, picture, type). Sheets made
//! before this existed show up by themselves.

use serde::Serialize;
use uuid::Uuid;

use crate::characters::colors;
use crate::project::document::{Document, Portrait};
use crate::project::model::Project;

/// Sheet kind of the documents that are places.
pub const PLACE_SHEET: &str = "place";

#[derive(Debug, Clone, Serialize)]
pub struct PlaceDto {
    /// The sheet document.
    pub id: Uuid,
    pub name: String,
    /// Effective colour, CSS hex.
    pub color: String,
    pub picture: Option<Portrait>,
    /// Type of place; empty for none.
    pub kind: String,
}

pub fn is_place(d: &Document) -> bool {
    d.sheet.as_ref().is_some_and(|s| s.kind == PLACE_SHEET)
}

/// Place sheets outside the Trash, oldest first, so that a new place never
/// takes the colour of an older one.
pub fn sheets(project: &Project) -> Vec<&Document> {
    project.sheets(Some(PLACE_SHEET))
}

fn colors_of(sheets: &[&Document]) -> Vec<String> {
    colors::assign(sheets.iter().map(|d| d.place.as_ref().map_or("", |p| p.color.as_str())))
}

pub fn list(project: &Project) -> Vec<PlaceDto> {
    let sheets = sheets(project);
    let colors = colors_of(&sheets);
    sheets
        .iter()
        .zip(colors)
        .map(|(d, color)| {
            let profile = d.place.clone().unwrap_or_default();
            PlaceDto { id: d.id, name: d.title.clone(), color, picture: profile.picture, kind: profile.kind }
        })
        .collect()
}

/// Store the colour a place has now, so it keeps it when others come and go.
/// Does nothing when the user already chose one.
pub fn fix_color(project: &mut Project, id: Uuid) {
    let color = {
        let sheets = sheets(project);
        let Some(i) = sheets.iter().position(|d| d.id == id) else { return };
        colors_of(&sheets).swap_remove(i)
    };
    if let Some(d) = project.get_mut(id) {
        let profile = d.place.get_or_insert_with(Default::default);
        if profile.color.is_empty() {
            profile.color = color;
        }
    }
}
