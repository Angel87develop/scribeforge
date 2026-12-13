//! Characters: the list for the Characters panel, and each one's name,
//! colour, other names and portrait.

use serde::Deserialize;
use tauri::State;

use crate::characters::{self, colors, names, CharacterDto};
use crate::errors::{AppError, AppResult};
use crate::state::AppState;

use super::common::*;

/// Every character, oldest first, with how often the story names it.
#[tauri::command]
pub fn list_characters(state: State<'_, AppState>) -> AppResult<Vec<CharacterDto>> {
    state.with_project(|p| Ok(characters::list(p)))
}

/// What to change on a character; absent fields stay as they are.
#[derive(Debug, Clone, Deserialize, Default)]
pub struct UpdateCharacterArgs {
    pub id: String,
    #[serde(default)]
    pub name: Option<String>,
    /// CSS hex colour.
    #[serde(default)]
    pub color: Option<String>,
    #[serde(default)]
    pub aliases: Option<Vec<String>>,
    #[serde(flatten)]
    pub picture: PortraitChange,
    /// Part in the story; empty for none.
    #[serde(default)]
    pub role: Option<String>,
}

/// Change a character in one step. Returns the whole list, because names and
/// counts of the others may change with it.
#[tauri::command]
pub fn update_character(
    state: State<'_, AppState>,
    args: UpdateCharacterArgs,
) -> AppResult<Vec<CharacterDto>> {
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
            .filter(|d| characters::is_character(d))
            .ok_or_else(|| AppError::DocumentNotFound(args.id.clone()))?;
        if let Some(name) = name {
            doc.title = name;
        }
        let title = doc.title.clone();
        let profile = doc.character.get_or_insert_with(Default::default);
        if let Some(color) = &args.color {
            profile.color = color.to_lowercase();
        }
        if let Some(aliases) = &args.aliases {
            profile.aliases = Some(names::clean_aliases(&title, aliases));
        }
        if let Some(role) = args.role {
            profile.role = role;
        }
        args.picture.apply(image, &mut profile.portrait, &mut p.assets);
        doc.touch();
        p.touch();
        Ok(characters::list(p))
    })
}

/// The whole picture of a character or a place, as a data URL.
#[tauri::command]
pub fn get_character_portrait(state: State<'_, AppState>, id: String) -> AppResult<String> {
    let id = parse_uuid(&id)?;
    state.with_project(|p| {
        let asset = p
            .assets
            .get(&id)
            .ok_or_else(|| AppError::Other(format!("missing asset bytes for {id}")))?;
        Ok(image_data_url(&asset.mime_type, &asset.bytes))
    })
}
