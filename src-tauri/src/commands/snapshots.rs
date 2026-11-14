//! Snapshots: saved versions of a document, comparison and restore.

use tauri::State;

use crate::errors::{AppError, AppResult};
use crate::project::document::DocumentDto;
use crate::state::AppState;
use crate::writing::snapshots::{Snapshot, SnapshotMeta};

use super::common::*;

// ---------------------------------------------------------------------------
// Snapshots
// ---------------------------------------------------------------------------

#[tauri::command]
pub fn create_snapshot(
    state: State<'_, AppState>,
    document_id: String,
    name: Option<String>,
) -> AppResult<SnapshotMeta> {
    let id = parse_uuid(&document_id)?;
    state.mutate_project(|p| {
        p.take_snapshot(id, name.as_deref().unwrap_or(""))
            .map_err(tree_err)
    })
}

#[tauri::command]
pub fn list_snapshots(
    state: State<'_, AppState>,
    document_id: String,
) -> AppResult<Vec<SnapshotMeta>> {
    let id = parse_uuid(&document_id)?;
    state.with_project(|p| Ok(p.list_snapshots(id)))
}

#[tauri::command]
pub fn get_snapshot(
    state: State<'_, AppState>,
    document_id: String,
    snapshot_id: String,
) -> AppResult<Snapshot> {
    let id = parse_uuid(&document_id)?;
    let sid = parse_uuid(&snapshot_id)?;
    state.with_project(|p| {
        p.snapshot(id, sid)
            .cloned()
            .ok_or_else(|| AppError::DocumentNotFound(snapshot_id.clone()))
    })
}

#[tauri::command]
pub fn rename_snapshot(
    state: State<'_, AppState>,
    document_id: String,
    snapshot_id: String,
    name: String,
) -> AppResult<()> {
    let id = parse_uuid(&document_id)?;
    let sid = parse_uuid(&snapshot_id)?;
    state.mutate_project(|p| p.rename_snapshot(id, sid, &name).map_err(tree_err))
}

#[tauri::command]
pub fn delete_snapshot(
    state: State<'_, AppState>,
    document_id: String,
    snapshot_id: String,
) -> AppResult<()> {
    let id = parse_uuid(&document_id)?;
    let sid = parse_uuid(&snapshot_id)?;
    state.mutate_project(|p| p.delete_snapshot(id, sid).map_err(tree_err))
}

/// Put a snapshot's text back into the document. The text it replaces is
/// kept as a new snapshot.
#[tauri::command]
pub fn restore_snapshot(
    state: State<'_, AppState>,
    document_id: String,
    snapshot_id: String,
) -> AppResult<DocumentDto> {
    let id = parse_uuid(&document_id)?;
    let sid = parse_uuid(&snapshot_id)?;
    state.mutate_project(|p| {
        p.restore_snapshot(id, sid).map_err(tree_err)?;
        let doc = p
            .get(id)
            .ok_or_else(|| AppError::DocumentNotFound(document_id.clone()))?;
        Ok(doc.into())
    })
}

/// Compare a snapshot with the current text, or with another snapshot when
/// `other_id` is given (the older one is treated as the original).
#[tauri::command]
pub fn diff_snapshot(
    state: State<'_, AppState>,
    document_id: String,
    snapshot_id: String,
    other_id: Option<String>,
) -> AppResult<crate::writing::diff::DiffResult> {
    let id = parse_uuid(&document_id)?;
    let sid = parse_uuid(&snapshot_id)?;
    let other = other_id.as_deref().map(parse_uuid).transpose()?;
    state.with_project(|p| {
        let snap = p
            .snapshot(id, sid)
            .ok_or_else(|| AppError::DocumentNotFound(snapshot_id.clone()))?;
        match other {
            Some(oid) => {
                let o = p
                    .snapshot(id, oid)
                    .ok_or_else(|| AppError::DocumentNotFound(oid.to_string()))?;
                let (old, new) = if o.created_at < snap.created_at {
                    (o, snap)
                } else {
                    (snap, o)
                };
                Ok(crate::writing::diff::diff_docs(&old.content, &new.content))
            }
            None => {
                let doc = p
                    .get(id)
                    .ok_or_else(|| AppError::DocumentNotFound(document_id.clone()))?;
                Ok(crate::writing::diff::diff_docs(&snap.content, &doc.content))
            }
        }
    })
}
