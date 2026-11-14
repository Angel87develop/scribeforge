//! Backups on this computer: list and restore local backups.

use std::path::PathBuf;

use tauri::State;

use crate::errors::{AppError, AppResult};
use crate::state::AppState;
use crate::storage::read_project_from_path;
use crate::sync::{self};

// ---------------------------------------------------------------------------
// Backups on this computer
// ---------------------------------------------------------------------------

#[tauri::command]
pub fn list_local_backups(state: State<'_, AppState>) -> AppResult<Vec<sync::BackupDto>> {
    let id = state.with_project(|p| Ok(p.manifest.project_id))?;
    sync::list_backups(id)
}

/// Replace the open project's content with a backup and save it. The
/// version being replaced has its own backup from when it was saved.
#[tauri::command]
pub fn restore_local_backup(state: State<'_, AppState>, path: String) -> AppResult<()> {
    let id = state.with_project(|p| Ok(p.manifest.project_id))?;
    let dir = sync::local_backups_dir(id)?;
    let backup = PathBuf::from(path);
    if backup.parent() != Some(dir.as_path())
        || backup.extension().and_then(|e| e.to_str()) != Some("scri")
    {
        return Err(AppError::PathNotAllowed(backup.display().to_string()));
    }
    let mut restored = read_project_from_path(&backup)?;
    if restored.manifest.project_id != id {
        return Err(AppError::InvalidProject(
            "the backup holds a different project".into(),
        ));
    }
    state.mutate_project(|p| {
        restored.session = p.session.clone();
        *p = restored;
        Ok(())
    })?;
    state.save_now()
}
