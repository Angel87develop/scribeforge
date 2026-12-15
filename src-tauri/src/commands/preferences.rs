//! Preferences: application settings and the wallpaper, plus quitting the app.

use std::path::Path;

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, State};
use uuid::Uuid;

use crate::errors::{AppError, AppResult};
use crate::format_profiles::FormatSettings;
use crate::settings::{
    AppearanceSettings, CompositionSettings, EditorSettings, GeneralSettings, SavingSettings,
    SyncSettings, UpdateSettings,
};
use crate::state::AppState;

use super::common::*;

// ---------------------------------------------------------------------------
// Preferences
// ---------------------------------------------------------------------------

/// The user-editable part of the global settings (everything except the
/// recent-projects history).
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PreferencesDto {
    pub general: GeneralSettings,
    pub editor: EditorSettings,
    pub appearance: AppearanceSettings,
    pub saving: SavingSettings,
    pub composition: CompositionSettings,
    #[serde(default)]
    pub format: FormatSettings,
    #[serde(default)]
    pub sync: SyncSettings,
    #[serde(default)]
    pub updates: UpdateSettings,
    /// Where new projects go; empty means Documents/ScribeForge.
    #[serde(default)]
    pub default_project_dir: String,
}

fn preferences_of(s: &crate::settings::Settings) -> PreferencesDto {
    PreferencesDto {
        sync: s.sync.clone(),
        updates: s.updates.clone(),
        default_project_dir: s.default_project_dir.clone(),
        general: s.general.clone(),
        editor: s.editor.clone(),
        appearance: s.appearance.clone(),
        saving: s.saving.clone(),
        composition: s.composition.clone(),
        format: s.format.clone(),
    }
}

#[tauri::command]
pub fn get_preferences(state: State<'_, AppState>) -> PreferencesDto {
    preferences_of(&state.settings.read())
}

/// Replace the preferences, clamp them to valid ranges, save them to disk and
/// return what was stored.
#[tauri::command]
pub fn update_preferences(
    state: State<'_, AppState>,
    prefs: PreferencesDto,
) -> AppResult<PreferencesDto> {
    let stored = {
        let mut s = state.settings.write();
        s.general = prefs.general;
        s.editor = prefs.editor;
        s.appearance = prefs.appearance;
        s.saving = prefs.saving;
        s.composition = prefs.composition;
        s.format = prefs.format;
        // The device id is this computer's, never the preferences'.
        let device_id = s.sync.device_id;
        s.sync = prefs.sync;
        s.sync.device_id = device_id;
        // When it looked, and what was skipped, are the program's own notes.
        s.updates.automatic = prefs.updates.automatic;
        s.default_project_dir = prefs.default_project_dir;
        s.sanitize();
        preferences_of(&s)
    };
    state.settings.read().save()?;
    if let Ok(dir) = crate::settings::Settings::wallpaper_dir() {
        remove_unused_wallpapers(&dir, &[&stored.appearance.wallpaper.file]);
    }
    Ok(stored)
}

/// Store a wallpaper image (a data URL; the interface sends it already
/// scaled down) next to the settings file and return its file name, to be
/// put in `appearance.wallpaper.file`. Images no longer chosen are removed;
/// the one in the saved preferences is kept until they change.
#[tauri::command]
pub fn set_wallpaper(state: State<'_, AppState>, data_url: String) -> AppResult<String> {
    let (mime, bytes) = decode_image_data_url(&data_url)?;
    let ext = match mime.as_str() {
        "image/jpeg" => "jpg",
        "image/png" => "png",
        "image/webp" => "webp",
        _ => {
            return Err(AppError::Other(format!(
                "unsupported wallpaper type: {mime} (allowed: JPEG, PNG, WebP)"
            )))
        }
    };
    let dir = crate::settings::Settings::wallpaper_dir()?;
    std::fs::create_dir_all(&dir)?;
    let name = format!("wallpaper-{}.{ext}", Uuid::new_v4().simple());
    std::fs::write(dir.join(&name), &bytes)?;
    let saved = state.settings.read().appearance.wallpaper.file.clone();
    remove_unused_wallpapers(&dir, &[&saved, &name]);
    Ok(name)
}

/// The stored wallpaper image as a data URL.
#[tauri::command]
pub fn get_wallpaper(file: String) -> AppResult<String> {
    use base64::Engine;
    if !crate::settings::is_wallpaper_file_name(&file) {
        return Err(AppError::Other(format!("invalid wallpaper name: {file}")));
    }
    let bytes = std::fs::read(crate::settings::Settings::wallpaper_dir()?.join(&file))?;
    let mime = match file.rsplit_once('.').map(|(_, e)| e) {
        Some("png") => "image/png",
        Some("webp") => "image/webp",
        _ => "image/jpeg",
    };
    let b64 = base64::engine::general_purpose::STANDARD.encode(bytes);
    Ok(format!("data:{mime};base64,{b64}"))
}

/// Delete wallpaper files other than `keep`. Failures only cost disk space.
fn remove_unused_wallpapers(dir: &Path, keep: &[&str]) {
    let Ok(entries) = std::fs::read_dir(dir) else {
        return;
    };
    for entry in entries.flatten() {
        let name = entry.file_name().to_string_lossy().into_owned();
        if crate::settings::is_wallpaper_file_name(&name) && !keep.contains(&name.as_str()) {
            if let Err(e) = std::fs::remove_file(entry.path()) {
                log::warn!("Could not remove old wallpaper {name}: {e}");
            }
        }
    }
}

#[tauri::command]
pub fn quit_app(app: AppHandle, state: State<'_, AppState>) {
    log::info!("Quit requested");
    state.release_on_exit();
    app.exit(0);
}
