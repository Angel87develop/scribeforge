//! Image attachments: add, list, resize, remove and export images attached to a document.

use serde::Serialize;
use tauri::State;
use uuid::Uuid;

use crate::errors::{AppError, AppResult};
use crate::project::document::ImageAttachment;
use crate::project::model::AssetData;
use crate::state::AppState;

use super::common::*;

// ---------------------------------------------------------------------------
// Image attachments
// ---------------------------------------------------------------------------

/// Payload returned when an attachment is added or fetched.
#[derive(Debug, Clone, Serialize)]
pub struct AttachmentDto {
    pub id: String,
    pub document_id: String,
    pub filename: String,
    pub mime_type: String,
    pub display_width: u32,
    pub display_height: u32,
    /// data:<mime>;base64,<payload> — ready for an <img src>.
    pub data_url: String,
}

fn attachment_dto(
    att: &ImageAttachment,
    document_id: Uuid,
    bytes: &[u8],
    mime: &str,
) -> AttachmentDto {
    use base64::Engine;
    let b64 = base64::engine::general_purpose::STANDARD.encode(bytes);
    AttachmentDto {
        id: att.id.to_string(),
        document_id: document_id.to_string(),
        filename: att.filename.clone(),
        mime_type: mime.to_string(),
        display_width: att.display_width,
        display_height: att.display_height,
        data_url: format!("data:{mime};base64,{b64}"),
    }
}

/// Add an image attachment to a document's Notes tab. The bytes arrive as a
/// base64 data URL from the frontend (drag-and-drop or file picker).
#[tauri::command]
pub fn add_image_attachment(
    state: State<'_, AppState>,
    document_id: String,
    data_url: String,
    filename: Option<String>,
) -> AppResult<AttachmentDto> {
    let doc_id = parse_uuid(&document_id)?;
    let (mime, bytes) = decode_image_data_url(&data_url)?;

    let filename = filename.unwrap_or_else(|| format!("image.{}", extension_hint(&mime)));

    state.mutate_project(|p| {
        let att = ImageAttachment::new(filename, mime.clone());
        let att_id = att.id;
        p.assets.insert(
            att_id,
            AssetData {
                bytes,
                mime_type: mime.clone(),
                filename: att.filename.clone(),
            },
        );
        let doc = p
            .get_mut(doc_id)
            .ok_or_else(|| AppError::DocumentNotFound(document_id.clone()))?;
        doc.attachments.push(att.clone());
        doc.touch();
        Ok(attachment_dto(
            &att,
            doc_id,
            &p.assets[&att_id].bytes,
            &mime,
        ))
    })
}

/// List all attachments of a document (with data URLs for rendering).
#[tauri::command]
pub fn list_image_attachments(
    state: State<'_, AppState>,
    document_id: String,
) -> AppResult<Vec<AttachmentDto>> {
    let doc_id = parse_uuid(&document_id)?;
    state.with_project(|p| {
        let doc = p
            .get(doc_id)
            .ok_or_else(|| AppError::DocumentNotFound(document_id.clone()))?;
        let mut out = Vec::new();
        for att in &doc.attachments {
            let asset = p
                .assets
                .get(&att.id)
                .ok_or_else(|| AppError::Other(format!("missing asset bytes for {}", att.id)))?;
            out.push(attachment_dto(att, doc_id, &asset.bytes, &asset.mime_type));
        }
        Ok(out)
    })
}

/// Adjust the display size of an attachment.
#[tauri::command]
pub fn resize_image_attachment(
    state: State<'_, AppState>,
    document_id: String,
    attachment_id: String,
    width: u32,
    height: u32,
) -> AppResult<AttachmentDto> {
    let doc_id = parse_uuid(&document_id)?;
    let att_id = parse_uuid(&attachment_id)?;
    // Clamp to sane display bounds.
    let width = width.clamp(32, 4096);
    let height = height.clamp(32, 4096);
    state.mutate_project(|p| {
        let doc = p
            .get_mut(doc_id)
            .ok_or_else(|| AppError::DocumentNotFound(document_id.clone()))?;
        let att = doc
            .attachments
            .iter_mut()
            .find(|a| a.id == att_id)
            .ok_or_else(|| AppError::DocumentNotFound(attachment_id.clone()))?;
        att.display_width = width;
        att.display_height = height;
        let att_clone = att.clone();
        doc.touch();
        let asset = &p.assets[&att_id];
        Ok(attachment_dto(
            &att_clone,
            doc_id,
            &asset.bytes,
            &asset.mime_type,
        ))
    })
}

/// Remove an attachment and its asset bytes permanently.
#[tauri::command]
pub fn remove_image_attachment(
    state: State<'_, AppState>,
    document_id: String,
    attachment_id: String,
) -> AppResult<()> {
    let doc_id = parse_uuid(&document_id)?;
    let att_id = parse_uuid(&attachment_id)?;
    state.mutate_project(|p| {
        let doc = p
            .get_mut(doc_id)
            .ok_or_else(|| AppError::DocumentNotFound(document_id.clone()))?;
        let before = doc.attachments.len();
        doc.attachments.retain(|a| a.id != att_id);
        if doc.attachments.len() == before {
            return Err(AppError::DocumentNotFound(attachment_id.clone()));
        }
        doc.touch();
        p.assets.remove(&att_id);
        Ok(())
    })
}

/// Export an attachment to a file chosen with a native save dialog.
#[tauri::command]
pub fn export_image_attachment(
    state: State<'_, AppState>,
    attachment_id: String,
) -> AppResult<Option<String>> {
    let att_id = parse_uuid(&attachment_id)?;
    let (bytes, filename, mime) = state.with_project(|p| {
        // Find the attachment across all documents (it may belong to any doc).
        for doc in p.documents.values() {
            if let Some(att) = doc.attachments.iter().find(|a| a.id == att_id) {
                let asset = p
                    .assets
                    .get(&att_id)
                    .ok_or_else(|| AppError::Other(format!("missing asset bytes for {att_id}")))?;
                return Ok((
                    asset.bytes.clone(),
                    att.filename.clone(),
                    asset.mime_type.clone(),
                ));
            }
        }
        Err(AppError::DocumentNotFound(attachment_id.clone()))
    })?;

    let default_name = format!(
        "image-{}.{}",
        attachment_id.chars().take(8).collect::<String>(),
        extension_hint(&mime)
    );
    let Some(target) = rfd::FileDialog::new()
        .set_title(localized(&state, "Save Image", "Guardar imagen"))
        .add_filter(
            localized(&state, "Images", "Imágenes"),
            &["png", "jpg", "jpeg", "gif", "webp", "bmp", "svg"],
        )
        .set_file_name(if filename.is_empty() {
            default_name
        } else {
            filename
        })
        .save_file()
    else {
        return Ok(None);
    };
    std::fs::write(&target, &bytes)?;
    Ok(Some(target.to_string_lossy().to_string()))
}

fn extension_hint(mime: &str) -> &'static str {
    match mime {
        "image/png" => "png",
        "image/jpeg" => "jpg",
        "image/gif" => "gif",
        "image/webp" => "webp",
        "image/bmp" => "bmp",
        "image/svg+xml" => "svg",
        _ => "bin",
    }
}
