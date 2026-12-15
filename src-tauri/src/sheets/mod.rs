//! Sheets of anything: objects, factions, languages, whatever the story needs.
//!
//! A sheet is a document with structured fields (`Document::sheet`). Its kind
//! is "character", "place" or the id of one of the types that the user makes
//! here, each with its own fields, emblem, colour and map. `Document::look`
//! adds the colour and the picture of the ones of a type.

use std::collections::{BTreeMap, HashSet};
use std::sync::LazyLock;

use serde::{Deserialize, Serialize};
use uuid::Uuid;

use crate::characters::{self, colors, CHARACTER_SHEET};
use crate::places::{self, PLACE_SHEET};
use crate::project::document::{Portrait, SheetField};
use crate::project::model::Project;
use crate::relationships::map::RelationshipMap;

/// Sheets whose type was deleted.
pub const OTHER_SHEET: &str = "other";

/// A field that the new sheets of a type start with.
#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
pub struct FieldSpec {
    pub label: String,
    /// "choice", "check" or "level"; empty for text. Only how it is written:
    /// the value is always text.
    #[serde(default, skip_serializing_if = "String::is_empty")]
    pub kind: String,
    /// What to choose from.
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub options: Vec<String>,
}

/// A kind of sheet. Those of characters and places are only here when the
/// user changed their fields, and nothing else of them is used.
#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
pub struct SheetType {
    /// The kind of its sheets.
    pub id: String,
    /// "Object".
    #[serde(default)]
    pub name: String,
    /// "Objects".
    #[serde(default)]
    pub plural: String,
    #[serde(default)]
    pub icon: String,
    /// CSS hex colour.
    #[serde(default)]
    pub color: String,
    #[serde(default)]
    pub fields: Vec<FieldSpec>,
}

/// The types and their maps. Saved in `metadata/sheets.json`.
#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
pub struct SheetTypes {
    #[serde(default)]
    pub types: Vec<SheetType>,
    /// The map of each type, by its id, and the one of every sheet.
    #[serde(default)]
    pub maps: BTreeMap<String, RelationshipMap>,
}

static NO_MAP: LazyLock<RelationshipMap> = LazyLock::new(RelationshipMap::default);

impl SheetTypes {
    pub fn is_empty(&self) -> bool {
        self.types.is_empty() && self.maps.values().all(RelationshipMap::is_empty)
    }

    pub fn find(&self, id: &str) -> Option<&SheetType> {
        self.types.iter().find(|t| t.id == id)
    }

    pub fn map(&self, id: &str) -> &RelationshipMap {
        self.maps.get(id).unwrap_or(&NO_MAP)
    }

    pub fn map_mut(&mut self, id: &str) -> &mut RelationshipMap {
        self.maps.entry(id.to_string()).or_default()
    }

    pub fn image_ids(&self) -> impl Iterator<Item = Uuid> + '_ {
        self.maps.values().flat_map(|m| m.image_ids())
    }

    pub fn forget(&mut self, documents: &[Uuid]) {
        for map in self.maps.values_mut() {
            map.forget(documents);
        }
    }
}

/// One sheet, as the library and the maps show it.
#[derive(Debug, Clone, Serialize)]
pub struct SheetDto {
    pub id: Uuid,
    pub name: String,
    /// "character", "place" or the id of a type.
    pub kind: String,
    /// Effective colour, CSS hex; empty for the one of its type.
    pub color: String,
    pub picture: Option<Portrait>,
    /// The part of a character in the story, or the type of a place.
    pub tag: String,
    pub fields: Vec<SheetField>,
    /// How many relationships it has, its own and those of others.
    pub relations: usize,
}

/// Every sheet outside the Trash, oldest first.
pub fn list(project: &Project) -> Vec<SheetDto> {
    let sheets = project.sheets(None);
    let there: HashSet<Uuid> = sheets.iter().map(|d| d.id).collect();
    let mut relations: BTreeMap<Uuid, usize> = BTreeMap::new();
    for d in &sheets {
        for r in d.sheet.iter().flat_map(|s| &s.relations).filter(|r| r.target != d.id && there.contains(&r.target)) {
            *relations.entry(d.id).or_default() += 1;
            *relations.entry(r.target).or_default() += 1;
        }
    }
    let cast: BTreeMap<Uuid, String> =
        characters::colors(project).into_iter().chain(places::list(project).into_iter().map(|p| (p.id, p.color))).collect();
    sheets
        .iter()
        .filter_map(|d| {
            let sheet = d.sheet.as_ref()?;
            let (color, picture, tag) = match sheet.kind.as_str() {
                CHARACTER_SHEET => {
                    let c = d.character.clone().unwrap_or_default();
                    (cast.get(&d.id).cloned().unwrap_or_default(), c.portrait, c.role)
                }
                PLACE_SHEET => {
                    let p = d.place.clone().unwrap_or_default();
                    (cast.get(&d.id).cloned().unwrap_or_default(), p.picture, p.kind)
                }
                _ => {
                    let look = d.look.clone().unwrap_or_default();
                    (look.color, look.picture, String::new())
                }
            };
            Some(SheetDto {
                id: d.id,
                name: d.title.clone(),
                kind: sheet.kind.clone(),
                color,
                picture,
                tag,
                fields: sheet.fields.clone(),
                relations: relations.get(&d.id).copied().unwrap_or(0),
            })
        })
        .collect()
}

/// Labels are the same without capitals or spaces around.
fn same(a: &str, b: &str) -> bool {
    a.trim().to_lowercase() == b.trim().to_lowercase()
}

/// Store a type, new or changed, and bring its sheets up to date: fields with
/// another name take it, the ones that are gone leave if nothing was written
/// in them, and the new ones come in empty.
pub fn put(project: &mut Project, mut ty: SheetType, renamed: &[(String, String)], removed: &[String]) -> Result<(), String> {
    ty.id = ty.id.trim().to_string();
    if ty.id.is_empty() || ty.id == OTHER_SHEET {
        return Err("invalid type".into());
    }
    let built_in = ty.id == CHARACTER_SHEET || ty.id == PLACE_SHEET;
    ty.name = characters::names::tidy(&ty.name);
    ty.plural = characters::names::tidy(&ty.plural);
    if !built_in && (ty.name.is_empty() || !colors::is_hex(&ty.color)) {
        return Err("a type needs a name and a colour".into());
    }
    if ty.plural.is_empty() {
        ty.plural = ty.name.clone();
    }
    let mut seen = HashSet::new();
    ty.fields.retain_mut(|f| {
        f.label = f.label.trim().to_string();
        f.options.retain_mut(|o| {
            *o = o.trim().to_string();
            !o.is_empty()
        });
        if f.kind != "choice" {
            f.options.clear();
        }
        !f.label.is_empty() && seen.insert(f.label.to_lowercase())
    });

    let icon = icon_of(&ty);
    for doc in project.documents.values_mut() {
        let Some(sheet) = doc.sheet.as_mut().filter(|s| s.kind == ty.id) else { continue };
        // An icon that the user chose stays.
        if !built_in && doc.icon.starts_with("sheet:") && doc.icon != icon {
            doc.icon = icon.clone();
        }
        let before = sheet.fields.clone();
        for field in &mut sheet.fields {
            if let Some((_, now)) = renamed.iter().find(|(old, _)| same(old, &field.label)) {
                field.label = now.trim().to_string();
            }
        }
        sheet.fields.retain(|f| !f.value.trim().is_empty() || !removed.iter().any(|r| same(r, &f.label)));
        complete(&mut sheet.fields, &ty.fields);
        if sheet.fields != before {
            doc.touch();
        }
    }
    let types = &mut project.sheet_types.types;
    match types.iter_mut().find(|t| t.id == ty.id) {
        Some(old) => *old = ty,
        None => types.push(ty),
    }
    Ok(())
}

/// The icon of its documents in the binder: the emblem in its colour. The
/// interface gives it to the new ones.
fn icon_of(ty: &SheetType) -> String {
    format!("sheet:{}:{}", ty.icon, ty.color.trim_start_matches('#').to_lowercase())
}

/// Write one field of a sheet, adding it if it has none with that name.
pub fn set_field(fields: &mut Vec<SheetField>, label: &str, value: &str) {
    match fields.iter_mut().find(|f| same(&f.label, label)) {
        Some(field) => field.value = value.to_string(),
        None => fields.push(SheetField { label: label.trim().to_string(), value: value.to_string() }),
    }
}

/// Add the fields of a type that a sheet lacks, each after the one that goes
/// before it.
pub fn complete(fields: &mut Vec<SheetField>, specs: &[FieldSpec]) {
    let mut at = 0;
    for spec in specs {
        match fields.iter().position(|f| same(&f.label, &spec.label)) {
            Some(i) => at = i + 1,
            None => {
                fields.insert(at.min(fields.len()), SheetField { label: spec.label.clone(), value: String::new() });
                at += 1;
            }
        }
    }
}

/// Delete a type and its map. Its sheets stay, as sheets of no type.
pub fn remove(project: &mut Project, id: &str) {
    for doc in project.documents.values_mut() {
        if let Some(sheet) = doc.sheet.as_mut().filter(|s| s.kind == id) {
            sheet.kind = OTHER_SHEET.to_string();
            doc.touch();
        }
    }
    project.sheet_types.types.retain(|t| t.id != id);
    project.sheet_types.maps.remove(id);
}
