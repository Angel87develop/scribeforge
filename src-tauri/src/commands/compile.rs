//! Compile and export: presets, format profiles, export and preview.

use std::fs;

use tauri::State;

use crate::book;
use crate::compile::{self, CompileFormat, CompilePreset, CompileRequest};
use crate::errors::{AppError, AppResult};
use crate::format_profiles::{self};
use crate::state::AppState;

use super::book::design;
use super::common::*;

// ---------------------------------------------------------------------------
// Compile / export
// ---------------------------------------------------------------------------

#[tauri::command]
pub fn list_compile_presets(state: State<'_, AppState>) -> Vec<CompilePreset> {
    let mut list = compile::presets();
    let s = state.settings.read();
    let id = &s.format.active_profile;
    let name = format_profiles::builtin_name(id).unwrap_or_else(|| id.clone());
    list.insert(
        0,
        CompilePreset {
            id: format_profiles::COMPILE_PRESET_ID.into(),
            label: format!("Writing Format: {name}"),
            description:
                "Uses the active profile from Preferences › Format: font, line spacing, indents, \
                          page, margins, chapter start, scene separator and header."
                    .into(),
            settings: s.format.active().compile_settings(&s.general.language),
        },
    );
    // The writers say a few things by themselves.
    for preset in &mut list {
        preset.settings.language = s.general.language.clone();
    }
    drop(s);
    if let Ok(book) = state.with_project(|p| Ok(p.book.clone())) {
        list.insert(
            1,
            CompilePreset {
                id: book::COMPILE_PRESET_ID.into(),
                label: "Your Book".into(),
                description: "The pages as they are in the book view, with the design you gave them there.".into(),
                settings: design(&state, &book),
            },
        );
    }
    list
}

/// The built-in writing format profiles with their original values.
#[tauri::command]
pub fn list_format_profiles() -> Vec<format_profiles::BuiltinProfile> {
    format_profiles::builtin_profiles()
}

/// Compile the selection, asking where to save it with a native dialog.
/// Returns the written path, or `None` if the user cancelled.
#[tauri::command]
pub fn compile_project(
    state: State<'_, AppState>,
    request: CompileRequest,
) -> AppResult<Option<String>> {
    let (bytes, name) = state.with_project(|p| {
        let bytes = compile::compile(p, &request)?;
        Ok((bytes, p.manifest.name.clone()))
    })?;
    let ext = request.format.extension();
    let file_name = format!(
        "{}.{ext}",
        request
            .title
            .as_deref()
            .filter(|t| !t.trim().is_empty())
            .unwrap_or(&name)
            .trim()
    );
    let format_label = match request.format {
        CompileFormat::Txt => localized(&state, "Plain Text", "Texto sin formato"),
        CompileFormat::Markdown => "Markdown",
        CompileFormat::Html => localized(&state, "Web Page", "Página web"),
        CompileFormat::Docx => localized(&state, "Word Document", "Documento de Word"),
        CompileFormat::Pdf => localized(&state, "PDF Document", "Documento PDF"),
        CompileFormat::Epub => localized(&state, "EPUB Ebook", "Libro electrónico EPUB"),
    };
    let Some(target) = rfd::FileDialog::new()
        .set_title(localized(&state, "Compile Project", "Compilar proyecto"))
        .add_filter(format_label, &[ext])
        .set_file_name(&file_name)
        .save_file()
    else {
        return Ok(None);
    };
    let target = if target.extension().is_none() {
        target.with_extension(ext)
    } else {
        target
    };
    fs::write(&target, &bytes)?;
    Ok(Some(target.to_string_lossy().to_string()))
}

/// Compile to a string for the in-dialog preview (text formats only).
#[tauri::command]
pub fn compile_preview(state: State<'_, AppState>, request: CompileRequest) -> AppResult<String> {
    if !matches!(
        request.format,
        CompileFormat::Txt | CompileFormat::Markdown | CompileFormat::Html
    ) {
        return Err(AppError::Other(
            "preview is only available for text formats".into(),
        ));
    }
    let bytes = state.with_project(|p| compile::compile(p, &request))?;
    Ok(String::from_utf8_lossy(&bytes).to_string())
}
