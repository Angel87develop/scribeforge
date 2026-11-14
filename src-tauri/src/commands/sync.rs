//! Working from several computers: conflict detection, merging and conflict resolution for synced folders.

use std::path::{Path, PathBuf};

use serde::Serialize;
use tauri::State;
use uuid::Uuid;

use crate::errors::{AppError, AppResult};
use crate::state::AppState;
use crate::storage::{ensure_scri_extension, read_project_from_path};
use crate::sync::{self, merge};

use super::common::*;

// ---------------------------------------------------------------------------
// Working from several computers (synced folders)
// ---------------------------------------------------------------------------

/// What to tell the user before opening `path`: whether another computer
/// has it open or has a version still on its way.
#[tauri::command]
pub fn check_project_open(state: State<'_, AppState>, path: String) -> AppResult<sync::OpenCheck> {
    let path = ensure_scri_extension(&PathBuf::from(path));
    if !path.exists() {
        return Err(AppError::InvalidProject(format!(
            "file does not exist: {}",
            path.display()
        )));
    }
    let (device_id, warn) = {
        let s = state.settings.read();
        (s.sync.device_id, s.sync.warn_open_elsewhere)
    };
    sync::check_open(&path, device_id, warn)
}

/// Conflict copies of the open project, offered for combining once it is
/// open.
#[tauri::command]
pub fn list_conflict_copies(state: State<'_, AppState>) -> AppResult<Vec<sync::ConflictCopy>> {
    let guard = state.open_project.read();
    let path = guard.path.as_ref().ok_or(AppError::NoProjectOpen)?;
    let id = guard
        .project
        .as_ref()
        .ok_or(AppError::NoProjectOpen)?
        .manifest
        .project_id;
    Ok(sync::find_conflict_copies(path, id))
}

#[derive(Debug, Clone, Serialize)]
pub struct SyncStatusDto {
    /// "onedrive", "google_drive", "dropbox", "icloud", or null for a folder
    /// that only exists on this computer.
    pub provider: Option<&'static str>,
    pub read_only: bool,
}

#[tauri::command]
pub fn get_sync_status(state: State<'_, AppState>) -> AppResult<SyncStatusDto> {
    let guard = state.open_project.read();
    let path = guard.path.as_ref().ok_or(AppError::NoProjectOpen)?;
    Ok(SyncStatusDto {
        provider: sync::cloud_provider(path),
        read_only: guard.read_only,
    })
}

#[derive(Debug, Clone, Default, Serialize)]
pub struct SyncPollDto {
    /// Another computer saved a newer version of the file.
    pub external_change: bool,
    pub dirty: bool,
    /// Name of another computer that has the project open right now ("" if
    /// it has no name), or null.
    pub open_elsewhere: Option<String>,
    /// Name of the computer that saved the file last ("" if unknown).
    pub saved_by: String,
}

/// Called every few seconds while a project is open: tells other computers
/// this one still has it open, and reports versions saved elsewhere.
#[tauri::command]
pub fn sync_poll(state: State<'_, AppState>) -> AppResult<SyncPollDto> {
    let (path, known, read_only, last, dirty) = {
        let guard = state.open_project.read();
        let Some(path) = guard.path.clone() else {
            return Ok(SyncPollDto::default());
        };
        (
            path,
            guard.disk.clone(),
            guard.read_only,
            guard.last_heartbeat,
            guard.dirty,
        )
    };
    let own = state.settings.read().sync.device_id;
    let marker = sync::read_marker(&path);
    let other = marker.as_ref().filter(|m| m.device_id != own);
    let open_elsewhere = other
        .filter(|m| m.state == sync::MarkerState::Open && m.is_fresh())
        .map(|m| m.device_name.clone());
    let saved_by = other.map(|m| m.device_name.clone()).unwrap_or_default();
    let external_change = match &known {
        Some(k) => sync::changed_on_disk(&path, k)?.is_some(),
        None => false,
    };

    let due = last.map_or(true, |t| {
        chrono::Utc::now() - t >= chrono::Duration::seconds(sync::HEARTBEAT_SECS)
    });
    if !read_only && !external_change && open_elsewhere.is_none() && due {
        let hash = known.map(|k| k.hash).unwrap_or_default();
        state.write_marker(&path, sync::MarkerState::Open, &hash);
    }
    Ok(SyncPollDto {
        external_change,
        dirty,
        open_elsewhere,
        saved_by,
    })
}

#[derive(Debug, Clone, Serialize)]
pub struct ReloadDto {
    /// Titles of the documents that changed.
    pub changed: Vec<String>,
}

/// Take the version another computer saved. Only allowed with nothing
/// unsaved here; otherwise the conflict dialog combines both.
#[tauri::command]
pub fn reload_from_disk(state: State<'_, AppState>) -> AppResult<ReloadDto> {
    let (path, old, read_only) = {
        let guard = state.open_project.read();
        if guard.dirty {
            return Err(AppError::Other("there are unsaved changes".into()));
        }
        let path = guard.path.clone().ok_or(AppError::NoProjectOpen)?;
        let old = guard.project.clone().ok_or(AppError::NoProjectOpen)?;
        (path, old, guard.read_only)
    };
    let (mut project, disk) = read_with_disk_state(&path)?;
    if project.manifest.project_id != old.manifest.project_id {
        return Err(AppError::InvalidProject(
            "the file now holds a different project".into(),
        ));
    }
    let changed = merge::plan(&old, &project, None)
        .into_iter()
        .map(|i| i.title)
        .collect();
    project.session = old.session.clone();
    let mut guard = state.open_project.write();
    let last = guard.last_heartbeat;
    guard.set_loaded(project, path, Some(disk), read_only);
    guard.last_heartbeat = last;
    Ok(ReloadDto { changed })
}

#[derive(Debug, Clone, Serialize)]
pub struct ConflictDto {
    /// Name of the other computer ("" if unknown).
    pub device_name: String,
    /// File name of the conflict copy being combined, or null for the
    /// project file itself.
    pub copy_name: Option<String>,
    pub items: Vec<merge::MergeItem>,
}

/// Compare this computer's project with the version on disk, or with a
/// conflict copy (`copy_path`), document by document.
#[tauri::command]
pub fn get_sync_conflict(
    state: State<'_, AppState>,
    copy_path: Option<String>,
) -> AppResult<ConflictDto> {
    let (path, local_id) = {
        let guard = state.open_project.read();
        let path = guard.path.clone().ok_or(AppError::NoProjectOpen)?;
        let id = guard
            .project
            .as_ref()
            .ok_or(AppError::NoProjectOpen)?
            .manifest
            .project_id;
        (path, id)
    };
    let copy = copy_path
        .map(|c| checked_copy_path(&path, local_id, &c))
        .transpose()?;
    let (remote, disk) = match &copy {
        Some(c) => (read_project_from_path(c)?, None),
        None => {
            let (p, d) = read_with_disk_state(&path)?;
            (p, Some(d))
        }
    };
    if remote.manifest.project_id != local_id {
        return Err(AppError::InvalidProject(
            "the file now holds a different project".into(),
        ));
    }
    let own = state.settings.read().sync.device_id;
    let device_name = match &copy {
        Some(_) => String::new(),
        None => sync::read_marker(&path)
            .filter(|m| m.device_id != own)
            .map(|m| m.device_name)
            .unwrap_or_default(),
    };
    let copy_name = copy
        .as_ref()
        .and_then(|c| c.file_name())
        .map(|n| n.to_string_lossy().to_string());

    let mut guard = state.open_project.write();
    let local = guard.project.as_ref().ok_or(AppError::NoProjectOpen)?;
    let base = copy.is_none().then_some(&guard.base);
    let items = merge::plan(local, &remote, base);
    guard.pending_remote = Some(crate::state::PendingRemote {
        project: remote,
        copy_path: copy,
        disk,
    });
    Ok(ConflictDto {
        device_name,
        copy_name,
        items,
    })
}

/// A conflict copy must be a `.scri` next to the open project, holding the
/// same project.
fn checked_copy_path(project: &Path, project_id: Uuid, copy: &str) -> AppResult<PathBuf> {
    let copy = PathBuf::from(copy);
    let beside = copy.parent().is_some_and(|d| Some(d) == project.parent());
    if !beside || copy == project || copy.extension().and_then(|e| e.to_str()) != Some("scri") {
        return Err(AppError::PathNotAllowed(copy.display().to_string()));
    }
    if crate::storage::archive::read_project_id(&copy)? != project_id {
        return Err(AppError::InvalidProject(
            "the copy holds a different project".into(),
        ));
    }
    Ok(copy)
}

/// The other computer's text of a document (as the original) against this
/// computer's.
#[tauri::command]
pub fn sync_conflict_diff(
    state: State<'_, AppState>,
    id: String,
) -> AppResult<crate::writing::diff::DiffResult> {
    let id = parse_uuid(&id)?;
    let guard = state.open_project.read();
    let local = guard.project.as_ref().ok_or(AppError::NoProjectOpen)?;
    let pending = guard
        .pending_remote
        .as_ref()
        .ok_or(AppError::Other("no conflict to compare".into()))?;
    let theirs = pending
        .project
        .get(id)
        .ok_or_else(|| AppError::DocumentNotFound(id.to_string()))?;
    let mine = local
        .get(id)
        .ok_or_else(|| AppError::DocumentNotFound(id.to_string()))?;
    Ok(crate::writing::diff::diff_docs(
        &theirs.content,
        &mine.content,
    ))
}

/// Combine both versions with the user's choices (document id → "local",
/// "remote" or "both") and save the result.
#[tauri::command]
pub fn resolve_sync_conflict(
    state: State<'_, AppState>,
    choices: std::collections::HashMap<String, merge::Side>,
    snapshot_label: String,
) -> AppResult<()> {
    let choices = choices
        .into_iter()
        .map(|(k, v)| Ok((parse_uuid(&k)?, v)))
        .collect::<AppResult<std::collections::HashMap<Uuid, merge::Side>>>()?;
    {
        let mut guard = state.open_project.write();
        let pending = guard
            .pending_remote
            .take()
            .ok_or(AppError::Other("no conflict to resolve".into()))?;
        let local = guard.project.as_ref().ok_or(AppError::NoProjectOpen)?;
        let from_disk = pending.copy_path.is_none();
        let base = from_disk.then_some(&guard.base);
        let mut merged = merge::apply(
            local,
            &pending.project,
            base,
            &choices,
            snapshot_label.trim(),
        );
        merged.session = local.session.clone();
        guard.project = Some(merged);
        guard.dirty = true;
        if from_disk {
            // The combined project already contains what is on disk, so it
            // may now replace it.
            guard.base = merge::fingerprints(&pending.project);
            guard.disk = pending.disk;
        }
        if guard.read_only {
            return Ok(());
        }
    }
    state.save_now()
}

/// Forget a conflict read with `get_sync_conflict` without combining.
#[tauri::command]
pub fn cancel_sync_conflict(state: State<'_, AppState>) {
    state.open_project.write().pending_remote = None;
}

/// Move a combined conflict copy to the system recycle bin.
#[tauri::command]
pub fn trash_conflict_copy(state: State<'_, AppState>, path: String) -> AppResult<()> {
    let (project, id) = {
        let guard = state.open_project.read();
        let path = guard.path.clone().ok_or(AppError::NoProjectOpen)?;
        let id = guard
            .project
            .as_ref()
            .ok_or(AppError::NoProjectOpen)?
            .manifest
            .project_id;
        (path, id)
    };
    let copy = checked_copy_path(&project, id, &path)?;
    trash::delete(&copy)
        .map_err(|e| AppError::Other(format!("could not move the copy to the recycle bin: {e}")))
}

/// Edit a project that was opened read-only because another computer had
/// it open.
#[tauri::command]
pub fn sync_take_over(state: State<'_, AppState>) -> AppResult<()> {
    let (path, hash) = {
        let mut guard = state.open_project.write();
        let path = guard.path.clone().ok_or(AppError::NoProjectOpen)?;
        guard.read_only = false;
        (
            path,
            guard
                .disk
                .as_ref()
                .map(|d| d.hash.clone())
                .unwrap_or_default(),
        )
    };
    state.write_marker(&path, sync::MarkerState::Open, &hash);
    Ok(())
}
