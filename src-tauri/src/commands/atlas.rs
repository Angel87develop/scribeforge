//! The maps of the world and the picture of one of them. The pictures they
//! use are stored and read as the ones of the text (`text_images`).

use tauri::ipc::{InvokeBody, Request};
use tauri::State;

use crate::atlas::{Atlas, TravelRules, WorldMap};
use crate::errors::{AppError, AppResult};
use crate::state::AppState;

use super::common::*;

#[tauri::command]
pub fn get_atlas(state: State<'_, AppState>) -> AppResult<Atlas> {
    state.with_project(|p| Ok(p.atlas.clone()))
}

/// Store a map, new or not.
#[tauri::command]
pub fn save_world_map(state: State<'_, AppState>, mut map: WorldMap) -> AppResult<()> {
    map.sanitize();
    state.mutate_project(|p| {
        let ground = map.ground;
        // A new picture of the ground is stored after each change; the one
        // before is not needed any more.
        let old = p.atlas.put(map).and_then(|m| m.ground).filter(|g| Some(*g) != ground);
        if let Some(old) = old.filter(|old| !p.atlas.image_ids().any(|id| id == *old)) {
            p.assets.remove(&old);
        }
        p.touch();
        Ok(())
    })
}

#[tauri::command]
pub fn delete_world_map(state: State<'_, AppState>, id: String) -> AppResult<()> {
    let id = parse_uuid(&id)?;
    state.mutate_project(|p| {
        p.atlas.maps.retain(|m| m.id != id);
        p.touch();
        Ok(())
    })
}

/// The ways of travelling and the calendar, which all the maps share.
#[tauri::command]
pub fn save_travel_rules(state: State<'_, AppState>, rules: TravelRules) -> AppResult<()> {
    state.mutate_project(|p| {
        p.atlas.modes = rules.modes;
        p.atlas.usual = rules.usual;
        p.atlas.calendar = rules.calendar;
        p.touch();
        Ok(())
    })
}

/// Save the picture of a map where the user chooses. The bytes are the body
/// of the call, since a big one would take too long as text; its name and its
/// type are in the headers. Returns the path, or `None` when they close the
/// dialog.
#[tauri::command]
pub fn export_world_map(state: State<'_, AppState>, request: Request<'_>) -> AppResult<Option<String>> {
    let InvokeBody::Raw(bytes) = request.body() else {
        return Err(AppError::Other("expected the bytes of a picture".into()));
    };
    let header = |name: &str| request.headers().get(name).and_then(|v| v.to_str().ok()).unwrap_or_default().to_string();
    let jpeg = header("x-type") == "image/jpeg";
    verify_image_magic(bytes, if jpeg { "image/jpeg" } else { "image/png" })?;
    // Headers only carry plain letters.
    let name = urlencoding_decode(&header("x-name"));
    let name: String = name.chars().filter(|c| !r#"/\:*?"<>|"#.contains(*c) && !c.is_control()).collect();
    let ext = if jpeg { "jpg" } else { "png" };
    let Some(target) = rfd::FileDialog::new()
        .set_title(localized(&state, "Save Image", "Guardar imagen"))
        .add_filter(localized(&state, "Images", "Imágenes"), &[ext])
        .set_file_name(format!("{}.{ext}", name.trim()))
        .save_file()
    else {
        return Ok(None);
    };
    std::fs::write(&target, bytes)?;
    Ok(Some(target.to_string_lossy().to_string()))
}

/// Undo `encodeURIComponent`.
fn urlencoding_decode(text: &str) -> String {
    let bytes = text.as_bytes();
    let mut out = Vec::with_capacity(bytes.len());
    let mut i = 0;
    while i < bytes.len() {
        let code = (bytes[i] == b'%').then(|| text.get(i + 1..i + 3)).flatten().and_then(|h| u8::from_str_radix(h, 16).ok());
        match code {
            Some(b) => {
                out.push(b);
                i += 3;
            }
            None => {
                out.push(bytes[i]);
                i += 1;
            }
        }
    }
    String::from_utf8_lossy(&out).into_owned()
}

#[cfg(test)]
mod tests {
    #[test]
    fn decodes_names_with_accents() {
        assert_eq!(super::urlencoding_decode("Mapa%20de%20Le%C3%B3n%"), "Mapa de León%");
    }
}
