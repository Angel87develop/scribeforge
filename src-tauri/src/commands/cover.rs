//! The cover of the book: its design, its front as a picture and the file
//! for the printer. The pictures it uses are stored and read as the ones of
//! the text (`text_images`), and the picture of the front is saved as the one
//! of a map (`export_world_map`).

use serde::Deserialize;
use tauri::ipc::{InvokeBody, Request};
use tauri::State;
use uuid::Uuid;

use crate::cover::{self, Cover, Printed};
use crate::errors::{AppError, AppResult};
use crate::fonts;
use crate::project::model::AssetData;
use crate::state::AppState;

use super::common::*;

#[tauri::command]
pub fn get_cover(state: State<'_, AppState>) -> AppResult<Option<Cover>> {
    state.with_project(|p| Ok(p.cover.clone()))
}

/// Store the cover, or none to take it away. The picture of its front stays
/// until the interface sends the new one.
#[tauri::command]
pub fn save_cover(state: State<'_, AppState>, cover: Option<Cover>) -> AppResult<()> {
    state.mutate_project(|p| {
        let front = p.cover.as_ref().and_then(|c| c.front);
        p.cover = cover.map(|mut c| {
            c.sanitize();
            Cover { front, ..c }
        });
        if let (None, Some(front)) = (&p.cover, front) {
            p.assets.remove(&front);
        }
        p.touch();
        Ok(())
    })
}

/// The front as a picture (JPEG), which is the body of the call.
#[tauri::command]
pub fn set_cover_front(state: State<'_, AppState>, request: Request<'_>) -> AppResult<()> {
    let bytes = body(&request)?.to_vec();
    verify_image_magic(&bytes, "image/jpeg")?;
    state.mutate_project(|p| {
        let Some(cover) = &mut p.cover else { return Ok(()) };
        // The same picture is nothing new to save.
        if cover.front.and_then(|id| p.assets.get(&id)).is_some_and(|had| had.bytes == bytes) {
            return Ok(());
        }
        let id = Uuid::new_v4();
        let old = cover.front.replace(id);
        p.assets.insert(id, AssetData { bytes, mime_type: "image/jpeg".into(), filename: "cover".into() });
        if let Some(old) = old {
            p.assets.remove(&old);
        }
        p.touch();
        Ok(())
    })
}

#[derive(Debug, Deserialize)]
pub struct FontWanted {
    family: String,
    bold: bool,
    italic: bool,
}

/// Which of these fonts can go in a file just as they are. The letters of the
/// others are part of the picture.
#[tauri::command(async)]
pub fn fonts_for_print(wanted: Vec<FontWanted>) -> Vec<bool> {
    let ready = |w: &FontWanted| {
        let style = w.bold as usize + 2 * w.italic as usize;
        fonts::find(&w.family).and_then(|name| fonts::load(name, style)).is_some_and(|(_, has)| has == style)
    };
    wanted.iter().map(ready).collect()
}

#[derive(Debug, Deserialize)]
struct ToPrint {
    /// Width and height of the picture.
    pixels: (u32, u32),
    sheet: Printed,
}

/// Save the cover as a PDF for the printer, where the user chooses. The body
/// of the call is the length of a JSON text (four bytes), that text
/// (`ToPrint`) and the picture of the whole sheet. Returns the path, or `None`
/// when they close the dialog.
#[tauri::command]
pub fn export_cover(state: State<'_, AppState>, request: Request<'_>) -> AppResult<Option<String>> {
    let bytes = body(&request)?;
    let wrong = || AppError::Other("expected the cover and its picture".into());
    let length = u32::from_le_bytes(bytes.get(..4).and_then(|b| b.try_into().ok()).ok_or_else(wrong)?) as usize;
    let about: ToPrint = serde_json::from_slice(bytes.get(4..4 + length).ok_or_else(wrong)?)?;
    let picture = &bytes[4 + length..];
    verify_image_magic(picture, "image/jpeg")?;
    let pdf = cover::write_pdf(&about.sheet, picture, about.pixels)
        .ok_or_else(|| AppError::Other("a font of the cover is not installed".into()))?;

    let name: String = about.sheet.title.chars().filter(|c| !r#"/\:*?"<>|"#.contains(*c) && !c.is_control()).collect();
    let suffix = localized(&state, "cover", "cubierta");
    let Some(target) = rfd::FileDialog::new()
        .set_title(localized(&state, "Save the Cover", "Guardar la cubierta"))
        .add_filter(localized(&state, "PDF Document", "Documento PDF"), &["pdf"])
        .set_file_name(format!("{} - {suffix}.pdf", name.trim()))
        .save_file()
    else {
        return Ok(None);
    };
    std::fs::write(&target, pdf)?;
    Ok(Some(target.to_string_lossy().to_string()))
}

fn body<'a>(request: &'a Request<'_>) -> AppResult<&'a [u8]> {
    match request.body() {
        InvokeBody::Raw(bytes) => Ok(bytes),
        _ => Err(AppError::Other("expected the bytes of a picture".into())),
    }
}
