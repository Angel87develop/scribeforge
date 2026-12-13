//! Documents: binder CRUD (create, rename, duplicate, move, trash, restore, purge) and document updates.

use serde::Deserialize;
use tauri::State;

use crate::errors::{AppError, AppResult};
use crate::project::document::{
    CardPos, Comment, DocumentDto, DocumentKind, DocumentMetaDto, RichDoc, Sheet,
};
use crate::state::AppState;

use uuid::Uuid;

use super::common::*;

// ---------------------------------------------------------------------------
// Document CRUD
// ---------------------------------------------------------------------------

#[tauri::command]
pub fn create_document(
    state: State<'_, AppState>,
    parent: String,
    kind: String,
    title: Option<String>,
) -> AppResult<DocumentMetaDto> {
    let parent_id = parse_uuid(&parent)?;
    let doc_kind = match kind.as_str() {
        "document" => DocumentKind::Document,
        "folder" => DocumentKind::Folder,
        "research" => DocumentKind::Research,
        _ => return Err(AppError::Other(format!("invalid document kind: {kind}"))),
    };
    let title = title.unwrap_or_else(|| {
        match doc_kind {
            DocumentKind::Folder => localized(&state, "New Folder", "Nueva carpeta"),
            DocumentKind::Research => localized(&state, "New Note", "Nueva nota"),
            _ => localized(&state, "Untitled Document", "Documento sin título"),
        }
        .to_string()
    });

    let meta = state.mutate_project(|p| {
        let id = p
            .create_child(parent_id, doc_kind, &title)
            .map_err(tree_err)?;
        let doc = p
            .get(id)
            .ok_or_else(|| AppError::DocumentNotFound(id.to_string()))?;
        Ok(DocumentMetaDto::from_doc(doc, false))
    })?;
    Ok(meta)
}

#[tauri::command]
pub fn rename_document(
    state: State<'_, AppState>,
    id: String,
    title: String,
) -> AppResult<DocumentMetaDto> {
    let id = parse_uuid(&id)?;
    state.mutate_project(|p| {
        p.rename(id, &title).map_err(tree_err)?;
        let doc = p
            .get(id)
            .ok_or_else(|| AppError::DocumentNotFound(id.to_string()))?;
        let in_trash = p.in_trash(id);
        Ok(DocumentMetaDto::from_doc(doc, in_trash))
    })
}

#[tauri::command]
pub fn duplicate_document(state: State<'_, AppState>, id: String) -> AppResult<DocumentMetaDto> {
    let id = parse_uuid(&id)?;
    let suffix = localized(&state, "(copy)", "(copia)");
    state.mutate_project(|p| {
        let new_id = p.duplicate(id).map_err(tree_err)?;
        // The model names copies "<title> (copy)"; use the interface language.
        if suffix != "(copy)" {
            if let Some(doc) = p.get_mut(new_id) {
                if let Some(base) = doc.title.strip_suffix(" (copy)") {
                    doc.title = format!("{base} {suffix}");
                }
            }
        }
        let doc = p
            .get(new_id)
            .ok_or_else(|| AppError::DocumentNotFound(new_id.to_string()))?;
        let in_trash = p.in_trash(new_id);
        Ok(DocumentMetaDto::from_doc(doc, in_trash))
    })
}

#[tauri::command]
pub fn move_document(
    state: State<'_, AppState>,
    id: String,
    new_parent: String,
    index: Option<i32>,
) -> AppResult<()> {
    let id = parse_uuid(&id)?;
    let parent_id = parse_uuid(&new_parent)?;
    state.mutate_project(|p| {
        p.move_node(id, parent_id, index.unwrap_or(i32::MAX))
            .map_err(tree_err)
    })
}

#[tauri::command]
pub fn move_to_trash(state: State<'_, AppState>, id: String) -> AppResult<()> {
    let id = parse_uuid(&id)?;
    state.mutate_project(|p| p.move_to_trash(id).map_err(tree_err))
}

#[tauri::command]
pub fn restore_from_trash(state: State<'_, AppState>, id: String) -> AppResult<DocumentMetaDto> {
    let id = parse_uuid(&id)?;
    state.mutate_project(|p| {
        let destination = p.restore_from_trash(id).map_err(tree_err)?;
        let doc = p
            .get(id)
            .ok_or_else(|| AppError::DocumentNotFound(id.to_string()))?;
        let _ = destination;
        Ok(DocumentMetaDto::from_doc(doc, false))
    })
}

#[tauri::command]
pub fn purge_document(state: State<'_, AppState>, id: String) -> AppResult<()> {
    let id = parse_uuid(&id)?;
    state.mutate_project(|p| p.purge_subtree(id).map_err(tree_err))
}

#[tauri::command]
pub fn empty_trash(state: State<'_, AppState>) -> AppResult<usize> {
    state.mutate_project(|p| p.empty_trash().map_err(tree_err))
}

/// Update a document's rich-text content, synopsis, notes, labels and/or
/// status in one call. Recomputes the word count.
#[derive(Debug, Clone, Deserialize, Default)]
pub struct UpdateDocumentArgs {
    pub id: String,
    #[serde(default)]
    pub title: Option<String>,
    #[serde(default)]
    pub content: Option<RichDoc>,
    #[serde(default)]
    pub synopsis: Option<String>,
    /// Corkboard card title; an empty string falls back to the document title.
    #[serde(default)]
    pub card_title: Option<String>,
    /// Binder icon id; an empty string resets to the default icon.
    #[serde(default)]
    pub icon: Option<String>,
    #[serde(default)]
    pub notes: Option<String>,
    #[serde(default)]
    pub labels: Option<Vec<String>>,
    #[serde(default)]
    pub status: Option<String>,
    /// Word-count target; 0 removes it.
    #[serde(default)]
    pub word_goal: Option<u32>,
    /// The full list of margin comments.
    #[serde(default)]
    pub comments: Option<Vec<Comment>>,
    /// Character/place sheet; see `remove_sheet` to drop it.
    #[serde(default)]
    pub sheet: Option<Sheet>,
    #[serde(default)]
    pub remove_sheet: bool,
    /// Freeform corkboard position; see `clear_card_pos` to drop it.
    #[serde(default)]
    pub card_pos: Option<CardPos>,
    #[serde(default)]
    pub clear_card_pos: bool,
}

#[tauri::command]
pub fn update_document(
    state: State<'_, AppState>,
    args: UpdateDocumentArgs,
) -> AppResult<DocumentDto> {
    let id = parse_uuid(&args.id)?;
    state.mutate_project(|p| {
        let doc = p
            .get_mut(id)
            .ok_or_else(|| AppError::DocumentNotFound(id.to_string()))?;
        if let Some(title) = &args.title {
            let t = title.trim();
            if t.is_empty() {
                return Err(AppError::InvalidName("title cannot be empty".into()));
            }
            doc.title = t.to_string();
        }
        if let Some(content) = &args.content {
            doc.content = content.clone();
        }
        if let Some(synopsis) = &args.synopsis {
            doc.synopsis = synopsis.clone();
        }
        if let Some(card_title) = &args.card_title {
            doc.card_title = card_title.trim().to_string();
        }
        if let Some(icon) = &args.icon {
            doc.icon = icon.trim().to_string();
        }
        if let Some(notes) = &args.notes {
            doc.notes = notes.clone();
        }
        if let Some(labels) = &args.labels {
            doc.labels = labels.clone();
        }
        if let Some(status) = &args.status {
            doc.status = status.clone();
        }
        if let Some(goal) = args.word_goal {
            doc.word_goal = goal.min(10_000_000);
        }
        if let Some(comments) = &args.comments {
            doc.comments = comments.clone();
        }
        if let Some(sheet) = &args.sheet {
            doc.sheet = Some(sheet.clone());
        }
        if args.remove_sheet {
            doc.sheet = None;
        }
        if let Some(pos) = args.card_pos {
            if pos.x.is_finite() && pos.y.is_finite() {
                doc.card_pos = Some(CardPos {
                    x: pos.x.clamp(0.0, 20_000.0),
                    y: pos.y.clamp(0.0, 20_000.0),
                });
            }
        }
        if args.clear_card_pos {
            doc.card_pos = None;
        }
        let words_before = doc.word_count as i64;
        doc.touch();
        let delta = doc.word_count as i64 - words_before;
        let dto: DocumentDto = (&*doc).into();
        // A new character or place keeps the colour it was given.
        if args.sheet.is_some() {
            crate::characters::fix_color(p, id);
            crate::places::fix_color(p, id);
        }
        // Typing in the editor is what counts as writing.
        if args.content.is_some() {
            p.record_writing(id, delta);
        }
        Ok(dto)
    })
}

#[tauri::command]
pub fn get_document(state: State<'_, AppState>, id: String) -> AppResult<DocumentDto> {
    let uuid = Uuid::parse_str(&id).map_err(|_| AppError::DocumentNotFound(id.clone()))?;
    state.with_project(|p| {
        let doc = p
            .get(uuid)
            .ok_or_else(|| AppError::DocumentNotFound(id.clone()))?;
        Ok(doc.into())
    })
}
