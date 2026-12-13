//! Helpers shared by the command modules: project opening, id parsing,
//! localised messages, image decoding and the pictures of characters and
//! places.

use std::collections::HashMap;
use std::path::Path;

use serde::{Deserialize, Serialize};
use tauri::State;
use uuid::Uuid;

use crate::errors::{AppError, AppResult};
use crate::project::document::{Portrait, PortraitView};
use crate::project::model::{AssetData, TreeError};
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

/// `data:<mime>;base64,<payload>`, ready for an `<img src>`.
pub(super) fn image_data_url(mime: &str, bytes: &[u8]) -> String {
    use base64::Engine;
    let b64 = base64::engine::general_purpose::STANDARD.encode(bytes);
    format!("data:{mime};base64,{b64}")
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

/// What to change in the picture of a character or a place; by default it
/// stays as it is.
#[derive(Debug, Clone, Deserialize, Default)]
pub struct PortraitChange {
    /// A new picture, as a data URL.
    #[serde(default)]
    pub portrait: Option<String>,
    /// The part of the picture shown in the circle.
    #[serde(default)]
    pub portrait_view: Option<PortraitView>,
    #[serde(default)]
    pub remove_portrait: bool,
}

impl PortraitChange {
    /// The new picture. Checked apart, before anything is changed.
    pub(super) fn image(&self) -> AppResult<Option<(String, Vec<u8>)>> {
        self.portrait.as_deref().map(decode_image_data_url).transpose()
    }

    pub(super) fn apply(
        &self,
        image: Option<(String, Vec<u8>)>,
        portrait: &mut Option<Portrait>,
        assets: &mut HashMap<Uuid, AssetData>,
    ) {
        let old = portrait.map(|x| x.id);
        if let Some((mime_type, bytes)) = image {
            let id = Uuid::new_v4();
            assets.insert(id, AssetData { bytes, mime_type, filename: "portrait".into() });
            *portrait = Some(Portrait { id, view: PortraitView { x: 0.5, y: 0.5, zoom: 1.0 } });
        } else if self.remove_portrait {
            *portrait = None;
        }
        if let (Some(portrait), Some(view)) = (portrait.as_mut(), self.portrait_view) {
            portrait.view = view.sanitize();
        }
        if let Some(old) = old.filter(|o| Some(*o) != portrait.map(|x| x.id)) {
            assets.remove(&old);
        }
    }
}

/// The bytes of a PNG drawn by the interface to be saved outside the project.
/// Unlike a picture that goes into it, it can be of any size.
pub(super) fn decode_png_data_url(data_url: &str) -> AppResult<Vec<u8>> {
    use base64::Engine;
    let payload = data_url
        .strip_prefix("data:image/png;base64,")
        .ok_or_else(|| AppError::Other("invalid data URL: expected a PNG".into()))?;
    let bytes = base64::engine::general_purpose::STANDARD
        .decode(payload)
        .map_err(|e| AppError::Other(format!("invalid base64 payload: {e}")))?;
    verify_image_magic(&bytes, "image/png")?;
    Ok(bytes)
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
