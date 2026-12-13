//! Scene breaks: the design that new breaks of this project use. It arrives
//! with the rest of the project (`CurrentProjectDto::scene_break`).

use tauri::State;

use crate::errors::AppResult;
use crate::scene_breaks;
use crate::state::AppState;

/// Returns the design as stored: empty for the basic line.
#[tauri::command]
pub fn set_scene_break(state: State<'_, AppState>, design: String) -> AppResult<String> {
    let design = scene_breaks::normalize(&design);
    state.mutate_project(|p| {
        p.manifest.config.scene_break = design.clone();
        p.touch();
        Ok(design)
    })
}
