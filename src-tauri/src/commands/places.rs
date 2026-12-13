//! Places: the list for the map of places, and each one's name, colour,
//! picture and type.

use serde::Deserialize;
use tauri::State;

use crate::characters::{colors, names};
use crate::errors::{AppError, AppResult};
use crate::places::{self, PlaceDto};
use crate::state::AppState;

use super::common::*;

/// Every place, oldest first.
#[tauri::command]
pub fn list_places(state: State<'_, AppState>) -> AppResult<Vec<PlaceDto>> {
    state.with_project(|p| Ok(places::list(p)))
}

/// What to change on a place; absent fields stay as they are.
#[derive(Debug, Clone, Deserialize, Default)]
pub struct UpdatePlaceArgs {
    pub id: String,
    #[serde(default)]
    pub name: Option<String>,
    /// CSS hex colour.
    #[serde(default)]
    pub color: Option<String>,
    /// Type of place; empty for none.
    #[serde(default)]
    pub kind: Option<String>,
    #[serde(flatten)]
    pub picture: PortraitChange,
}

/// Change a place in one step. Returns the whole list, because the colours of
/// the others may change with it.
#[tauri::command]
pub fn update_place(state: State<'_, AppState>, args: UpdatePlaceArgs) -> AppResult<Vec<PlaceDto>> {
    let id = parse_uuid(&args.id)?;
    let image = args.picture.image()?;
    if args.color.as_deref().is_some_and(|c| !colors::is_hex(c)) {
        return Err(AppError::Other("invalid colour".into()));
    }
    let name = args.name.as_deref().map(names::tidy);
    if name.as_deref() == Some("") {
        return Err(AppError::InvalidName("name cannot be empty".into()));
    }

    state.mutate_project(|p| {
        let doc = p
            .documents
            .get_mut(&id)
            .filter(|d| places::is_place(d))
            .ok_or_else(|| AppError::DocumentNotFound(args.id.clone()))?;
        if let Some(name) = name {
            doc.title = name;
        }
        let profile = doc.place.get_or_insert_with(Default::default);
        if let Some(color) = &args.color {
            profile.color = color.to_lowercase();
        }
        if let Some(kind) = args.kind {
            profile.kind = kind;
        }
        args.picture.apply(image, &mut profile.picture, &mut p.assets);
        doc.touch();
        p.touch();
        Ok(places::list(p))
    })
}
