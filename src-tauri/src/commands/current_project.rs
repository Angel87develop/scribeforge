//! Current project: the summary of the open project and its document tree queries.

use serde::Serialize;
use tauri::State;
use uuid::Uuid;

use std::path::PathBuf;

use super::common::*;
use crate::errors::{AppError, AppResult};
use crate::project::document::DocumentMetaDto;
use crate::state::AppState;
use crate::storage::{ensure_scri_extension, write_project_to_path};

// ---------------------------------------------------------------------------
// Current project queries
// ---------------------------------------------------------------------------

#[derive(Debug, Clone, Serialize)]
pub struct CurrentProjectDto {
    pub path: String,
    pub project_id: String,
    pub name: String,
    pub author: Option<String>,
    pub binder: Vec<DocumentMetaDto>,
    pub word_count: u32,
    pub dirty: bool,
    /// Design of new scene breaks; empty for the basic line.
    pub scene_break: String,
}

#[tauri::command]
pub fn get_current_project(state: State<'_, AppState>) -> AppResult<CurrentProjectDto> {
    let path_str;
    let project_id;
    let name;
    let author;
    let dirty;
    let scene_break;
    {
        let open = state.open_project.read();
        let project = open.project.as_ref().ok_or(AppError::NoProjectOpen)?;
        let path = open.path.as_ref().ok_or(AppError::NoProjectOpen)?;
        path_str = path.to_string_lossy().to_string();
        project_id = project.manifest.project_id.to_string();
        name = project.manifest.name.clone();
        author = project.manifest.author.clone();
        dirty = open.dirty;
        scene_break = crate::scene_breaks::normalize(&project.manifest.config.scene_break);
    }
    let binder = state.with_project(|p| Ok(p.binder_listing()))?;
    let word_count = state.with_project(|p| Ok(p.manuscript_word_count()))?;
    Ok(CurrentProjectDto {
        path: path_str,
        project_id,
        name,
        author,
        binder,
        word_count,
        dirty,
        scene_break,
    })
}

// ---------------------------------------------------------------------------
// Saving and closing
// ---------------------------------------------------------------------------

/// Whether the open project has unsaved changes.
#[tauri::command]
pub fn is_project_dirty(state: State<'_, AppState>) -> AppResult<bool> {
    Ok(state.open_project.read().dirty)
}

#[tauri::command]
pub fn save_current_project(state: State<'_, AppState>) -> AppResult<()> {
    state.save_now()
}

/// Autosave hook: saves only when dirty. Returns true if a write happened.
#[tauri::command]
pub fn autosave_project(state: State<'_, AppState>) -> AppResult<bool> {
    state.save_if_dirty()
}

/// Save a copy of the open project to a new path (Save As).
#[tauri::command]
pub fn save_project_as(state: State<'_, AppState>, path: String) -> AppResult<OpenProjectResult> {
    let path = ensure_scri_extension(&PathBuf::from(path));
    if path.exists() {
        return Err(AppError::InvalidName(format!(
            "a file already exists at {}",
            path.display()
        )));
    }
    let (mut project, _) = {
        let guard = state.open_project.read();
        let project = guard.project.as_ref().ok_or(AppError::NoProjectOpen)?;
        (project.clone(), ())
    };
    // A copy saved on purpose is a project of its own: its own entry in
    // Recent, its own backups, and never mistaken for a sync conflict copy.
    project.manifest.project_id = Uuid::new_v4();
    project.manifest.touch();
    write_project_to_path(&project, &path)?;

    // Open the newly saved copy.
    open_project_internal(&state, &path, false)
}

#[tauri::command]
pub fn close_project(state: State<'_, AppState>) -> AppResult<()> {
    // Saves pending changes; fails with `ExternalChange` (and keeps the
    // project open) when another computer saved it meanwhile.
    state.release_project()?;
    *state.open_project.write() = Default::default();
    Ok(())
}
