//! The sheets of every kind, the types that the user makes, and the name,
//! colour and picture of the sheets of those types.

use serde::{Deserialize, Serialize};
use tauri::State;

use crate::characters::{colors, names, CHARACTER_SHEET};
use crate::errors::{AppError, AppResult};
use crate::places::PLACE_SHEET;
use crate::project::model::Project;
use crate::sheets::{self, SheetDto, SheetType};
use crate::state::AppState;

use super::common::*;

#[derive(Debug, Clone, Serialize)]
pub struct SheetsDto {
    pub types: Vec<SheetType>,
    /// Outside the Trash, oldest first.
    pub sheets: Vec<SheetDto>,
}

fn dto(p: &Project) -> SheetsDto {
    SheetsDto { types: p.sheet_types.types.clone(), sheets: sheets::list(p) }
}

#[tauri::command]
pub fn get_sheets(state: State<'_, AppState>) -> AppResult<SheetsDto> {
    state.with_project(|p| Ok(dto(p)))
}

/// Make or change a type. `renamed` holds the fields that have another name
/// now, with the old one first, and `removed` the ones that it had and not any
/// more: the sheets of the type follow.
#[tauri::command]
pub fn save_sheet_type(
    state: State<'_, AppState>,
    sheet_type: SheetType,
    renamed: Vec<(String, String)>,
    removed: Vec<String>,
) -> AppResult<SheetsDto> {
    state.mutate_project(|p| {
        sheets::put(p, sheet_type, &renamed, &removed).map_err(AppError::Other)?;
        p.touch();
        Ok(dto(p))
    })
}

/// Delete a type. Its sheets stay, without a type.
#[tauri::command]
pub fn delete_sheet_type(state: State<'_, AppState>, id: String) -> AppResult<SheetsDto> {
    state.mutate_project(|p| {
        sheets::remove(p, &id);
        p.touch();
        Ok(dto(p))
    })
}

/// What to change on a sheet; absent fields stay as they are.
#[derive(Debug, Clone, Deserialize, Default)]
pub struct UpdateSheetLookArgs {
    pub id: String,
    #[serde(default)]
    pub name: Option<String>,
    /// CSS hex colour; empty for the one of the type.
    #[serde(default)]
    pub color: Option<String>,
    #[serde(flatten)]
    pub picture: PortraitChange,
}

/// Change the name, the colour or the picture of a sheet that is neither a
/// character nor a place.
#[tauri::command]
pub fn update_sheet_look(state: State<'_, AppState>, args: UpdateSheetLookArgs) -> AppResult<SheetsDto> {
    let id = parse_uuid(&args.id)?;
    let image = args.picture.image()?;
    if args.color.as_deref().is_some_and(|c| !c.is_empty() && !colors::is_hex(c)) {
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
            .filter(|d| d.sheet.as_ref().is_some_and(|s| s.kind != CHARACTER_SHEET && s.kind != PLACE_SHEET))
            .ok_or_else(|| AppError::DocumentNotFound(args.id.clone()))?;
        if let Some(name) = name {
            doc.title = name;
        }
        let look = doc.look.get_or_insert_with(Default::default);
        if let Some(color) = &args.color {
            look.color = color.to_lowercase();
        }
        args.picture.apply(image, &mut look.picture, &mut p.assets);
        doc.touch();
        p.touch();
        Ok(dto(p))
    })
}

/// Write one field of a sheet, for the maps, which do not have the rest of it.
#[tauri::command]
pub fn set_sheet_field(state: State<'_, AppState>, id: String, label: String, value: String) -> AppResult<SheetsDto> {
    let uuid = parse_uuid(&id)?;
    state.mutate_project(|p| {
        let doc = p.documents.get_mut(&uuid).ok_or_else(|| AppError::DocumentNotFound(id.clone()))?;
        let sheet = doc.sheet.as_mut().ok_or_else(|| AppError::DocumentNotFound(id.clone()))?;
        sheets::set_field(&mut sheet.fields, &label, &value);
        doc.touch();
        p.touch();
        Ok(dto(p))
    })
}
