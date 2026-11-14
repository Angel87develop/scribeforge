//! Helpers shared by the command modules: project opening, id parsing,
//! localised messages and image decoding.

use std::path::Path;

use serde::Serialize;
use tauri::State;
use uuid::Uuid;

use crate::errors::{AppError, AppResult};
use crate::project::model::TreeError;
use crate::state::AppState;
use crate::storage::read_project_from_path;
use crate::sync::{self};

/// Read `path` and the state of the file it was read from, re-reading once
/// if the file changed meanwhile (a cloud client writing it).
pub(super) fn read_with_disk_state(
    path: &Path,
) -> AppResult<(crate::project::model::Project, sync::DiskState)> {
    let disk = sync::disk_state(path)?;
    let project = read_project_from_path(path)?;
    match sync::changed_on_disk(path, &disk)? {
        None => Ok((project, disk)),
        Some(_) => {
            let disk = sync::disk_state(path)?;
            Ok((read_project_from_path(path)?, disk))
        }
    }
}

pub(super) fn open_project_internal(
    state: &State<'_, AppState>,
    path: &Path,
    read_only: bool,
) -> AppResult<OpenProjectResult> {
    if !path.exists() {
        return Err(AppError::InvalidProject(format!(
            "file does not exist: {}",
            path.display()
        )));
    }
    let (project, disk) = read_with_disk_state(path)?;

    let name = project.manifest.name.clone();
    let id = project.manifest.project_id;
    let project_id = id.to_string();
    let manifest = serde_json::to_value(&project.manifest)?;
    let hash = disk.hash.clone();

    // The project open until now is no longer open on this computer.
    state.release_marker();
    state
        .open_project
        .write()
        .set_loaded(project, path.to_path_buf(), Some(disk), read_only);
    if !read_only {
        state.write_marker(path, sync::MarkerState::Open, &hash);
    }
    {
        let mut settings = state.settings.write();
        settings.record_recent(path.to_path_buf(), name, Some(id));
    }
    state.settings.read().save()?;

    Ok(OpenProjectResult {
        path: path.to_string_lossy().to_string(),
        project_id,
        manifest,
    })
}

#[derive(Debug, Clone, Serialize)]
pub struct OpenProjectResult {
    pub path: String,
    pub project_id: String,
    pub manifest: serde_json::Value,
}

/// Text for a native dialog in the interface language of the preferences.
/// Titles chosen by the interface arrive already translated.
pub(super) fn localized(
    state: &State<'_, AppState>,
    en: &'static str,
    es: &'static str,
) -> &'static str {
    if state.settings.read().general.language == "es" {
        es
    } else {
        en
    }
}

pub(super) fn validate_project_name(name: &str) -> AppResult<()> {
    let trimmed = name.trim();
    if trimmed.is_empty() {
        return Err(AppError::InvalidName("project name cannot be empty".into()));
    }
    if trimmed.len() > 120 {
        return Err(AppError::InvalidName("project name is too long".into()));
    }
    for c in trimmed.chars() {
        if matches!(c, '/' | '\\' | ':' | '*' | '?' | '"' | '<' | '>' | '|') {
            return Err(AppError::InvalidName(format!(
                "project name contains an illegal character: {c:?}"
            )));
        }
    }
    Ok(())
}

/// Convert a tree error into an AppError with a user-readable message.
pub(super) fn tree_err(e: TreeError) -> AppError {
    AppError::Other(e.to_string())
}

pub(super) fn parse_uuid(id: &str) -> AppResult<Uuid> {
    Uuid::parse_str(id).map_err(|_| AppError::DocumentNotFound(id.to_string()))
}

/// Decode "data:<mime>;base64,<payload>" into its type and bytes, checking
/// the type is an allowed image, the size is within the limit and the bytes
/// really are that kind of image.
pub(super) fn decode_image_data_url(data_url: &str) -> AppResult<(String, Vec<u8>)> {
    use base64::Engine;
    let rest = data_url
        .strip_prefix("data:")
        .ok_or_else(|| AppError::Other("invalid data URL: missing 'data:' prefix".into()))?;
    let (meta, payload) = rest
        .split_once(',')
        .ok_or_else(|| AppError::Other("invalid data URL: missing comma separator".into()))?;
    let mime = meta
        .strip_suffix(";base64")
        .ok_or_else(|| AppError::Other("invalid data URL: expected ';base64' payload".into()))?
        .to_string();

    if !is_allowed_image_mime(&mime) {
        return Err(AppError::Other(format!(
            "unsupported image type: {mime} (allowed: PNG, JPEG, GIF, WebP, BMP, SVG)"
        )));
    }

    let bytes = base64::engine::general_purpose::STANDARD
        .decode(payload)
        .map_err(|e| AppError::Other(format!("invalid base64 payload: {e}")))?;

    if bytes.len() > MAX_IMAGE_BYTES {
        return Err(AppError::Other(format!(
            "image is too large ({} KB); the limit is 10 MB",
            bytes.len() / 1024
        )));
    }
    // Defensive: sniff magic bytes to confirm the payload matches the claim.
    verify_image_magic(&bytes, &mime)?;
    Ok((mime, bytes))
}

/// Hard limit for a single imported image (10 MB).
pub(super) const MAX_IMAGE_BYTES: usize = 10 * 1024 * 1024;

pub(super) fn is_allowed_image_mime(mime: &str) -> bool {
    matches!(
        mime,
        "image/png" | "image/jpeg" | "image/gif" | "image/webp" | "image/bmp" | "image/svg+xml"
    )
}

/// Confirm the byte payload matches the declared MIME type (magic numbers).
pub(super) fn verify_image_magic(bytes: &[u8], mime: &str) -> AppResult<()> {
    let ok = match mime {
        "image/png" => {
            bytes.len() > 8 && bytes[..8] == [0x89, b'P', b'N', b'G', 0x0D, 0x0A, 0x1A, 0x0A]
        }
        "image/jpeg" => bytes.len() > 3 && bytes[..3] == [0xFF, 0xD8, 0xFF],
        "image/gif" => bytes.len() > 6 && (bytes[..6] == *b"GIF87a" || bytes[..6] == *b"GIF89a"),
        "image/bmp" => bytes.len() > 2 && bytes[..2] == [0x42, 0x4D],
        // WebP: RIFF....WEBP
        "image/webp" => bytes.len() > 12 && bytes[..4] == *b"RIFF" && bytes[8..12] == *b"WEBP",
        // SVG is textual; accept if it starts with '<' (after whitespace/BOM).
        "image/svg+xml" => {
            let head: Vec<u8> = bytes.iter().copied().take(64).collect();
            let trimmed = head
                .iter()
                .skip_while(|b| b.is_ascii_whitespace())
                .copied()
                .collect::<Vec<u8>>();
            trimmed.first() == Some(&b'<')
        }
        _ => false,
    };
    if !ok {
        return Err(AppError::Other(format!(
            "image data does not match the declared type ({mime})"
        )));
    }
    Ok(())
}
