//! Pictures of the text: storing the bytes of a new one and reading them
//! back. Where a picture goes is part of the text (`update_document`), and
//! saving keeps the bytes of the ones in use.

use tauri::State;
use uuid::Uuid;

use crate::errors::{AppError, AppResult};
use crate::project::model::AssetData;
use crate::state::AppState;

use super::common::*;

/// Store a picture and return its id.
#[tauri::command]
pub fn add_text_image(state: State<'_, AppState>, data_url: String) -> AppResult<String> {
    let (mime_type, bytes) = decode_image_data_url(&data_url)?;
    let id = Uuid::new_v4();
    state.mutate_project(|p| {
        p.assets.insert(id, AssetData { bytes, mime_type, filename: "picture".into() });
        Ok(id.to_string())
    })
}

/// A picture as a data URL.
#[tauri::command]
pub fn get_text_image(state: State<'_, AppState>, id: String) -> AppResult<String> {
    let id = parse_uuid(&id)?;
    state.with_project(|p| {
        let asset = p
            .assets
            .get(&id)
            .ok_or_else(|| AppError::Other(format!("missing asset bytes for {id}")))?;
        Ok(image_data_url(&asset.mime_type, &asset.bytes))
    })
}
