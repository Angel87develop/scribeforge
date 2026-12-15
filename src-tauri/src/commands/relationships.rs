//! The relationships between characters, between places or between any other
//! sheets, and the map that shows each of them.

use serde::Serialize;
use tauri::State;

use crate::errors::AppResult;
use crate::relationships::{self, map::RelationshipMap, About, Relationship};
use crate::state::AppState;

use super::common::*;

#[derive(Debug, Clone, Serialize)]
pub struct RelationshipMapDto {
    pub map: RelationshipMap,
    pub relationships: Vec<Relationship>,
}

#[tauri::command]
pub fn get_relationship_map(state: State<'_, AppState>, about: About) -> AppResult<RelationshipMapDto> {
    state.with_project(|p| {
        Ok(RelationshipMapDto { map: p.map_of(&about).clone(), relationships: relationships::list(p, &about) })
    })
}

/// The relationships alone, for the sheets.
#[tauri::command]
pub fn list_relationships(state: State<'_, AppState>, about: About) -> AppResult<Vec<Relationship>> {
    state.with_project(|p| Ok(relationships::list(p, &about)))
}

/// Store the whole map. The relationships go to the sheets.
#[tauri::command]
pub fn save_relationship_map(
    state: State<'_, AppState>,
    about: About,
    mut map: RelationshipMap,
    relationships: Vec<Relationship>,
) -> AppResult<()> {
    map.sanitize();
    state.mutate_project(|p| {
        relationships::replace(p, &about, &relationships);
        *p.map_of_mut(&about) = map;
        p.touch();
        Ok(())
    })
}

/// Save a drawing of a map, a PNG data URL, where the user chooses. Returns
/// the path, or `None` when they close the dialog.
#[tauri::command]
pub fn export_relationship_map(
    state: State<'_, AppState>,
    data_url: String,
    name: String,
) -> AppResult<Option<String>> {
    let bytes = decode_png_data_url(&data_url)?;
    let name: String = name.chars().filter(|c| !r#"/\:*?"<>|"#.contains(*c)).collect();
    let Some(target) = rfd::FileDialog::new()
        .set_title(localized(&state, "Save Image", "Guardar imagen"))
        .add_filter(localized(&state, "Images", "Imágenes"), &["png"])
        .set_file_name(format!("{}.png", name.trim()))
        .save_file()
    else {
        return Ok(None);
    };
    std::fs::write(&target, &bytes)?;
    Ok(Some(target.to_string_lossy().to_string()))
}
