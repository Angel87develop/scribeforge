//! Projects: templates, creating, opening, recent projects, Scrivener import and the native folder/file pickers.

use std::fs;
use std::path::{Path, PathBuf};

use serde::{Deserialize, Serialize};
use tauri::State;

use crate::errors::{AppError, AppResult};
use crate::state::AppState;
use crate::storage::{ensure_scri_extension, write_project_to_path};
use crate::templates::{
    build_project_from_template, categories, category_by_id, find_template, template_preview,
    templates_for_category, CategoryDto, TemplatePreview,
};

use super::common::*;

// ---------------------------------------------------------------------------
// Templates
// ---------------------------------------------------------------------------

#[tauri::command]
pub fn list_categories() -> Vec<CategoryDto> {
    categories()
        .iter()
        .map(|c| CategoryDto {
            id: c.id.to_string(),
            label: c.label.to_string(),
            description: c.description.to_string(),
        })
        .collect()
}

#[tauri::command]
pub fn list_templates(category: String) -> AppResult<Vec<TemplatePreview>> {
    if category_by_id(&category).is_none() {
        return Err(AppError::TemplateNotFound(format!(
            "unknown category: {category}"
        )));
    }
    Ok(templates_for_category(&category)
        .iter()
        .map(|t| (*t).into())
        .collect())
}

#[tauri::command]
pub fn get_template_preview(template_id: String) -> AppResult<TemplatePreview> {
    template_preview(&template_id)
}

// ---------------------------------------------------------------------------
// Recent projects
// ---------------------------------------------------------------------------

#[tauri::command]
pub fn list_recent_projects(state: State<'_, AppState>) -> AppResult<Vec<RecentProjectDto>> {
    let settings = state.settings.read();
    Ok(settings
        .recent_projects
        .iter()
        .map(|r| RecentProjectDto {
            path: r.path.to_string_lossy().to_string(),
            name: r.name.clone(),
            last_opened: r.last_opened,
            available: r.is_available(),
        })
        .collect())
}

#[derive(Debug, Clone, Serialize)]
pub struct RecentProjectDto {
    pub path: String,
    pub name: String,
    pub last_opened: chrono::DateTime<chrono::Utc>,
    pub available: bool,
}

#[tauri::command]
pub fn remove_recent_project(state: State<'_, AppState>, path: String) -> AppResult<()> {
    {
        let mut settings = state.settings.write();
        settings.remove_recent(&PathBuf::from(&path));
    }
    state.settings.read().save()?;
    Ok(())
}

// ---------------------------------------------------------------------------
// Open existing file
// ---------------------------------------------------------------------------

/// Let the user pick a `.scri` file. The frontend checks it with
/// `check_project_open` before opening it.
#[tauri::command]
pub fn pick_project_file(state: State<'_, AppState>) -> AppResult<Option<String>> {
    let file = rfd::FileDialog::new()
        .add_filter(
            localized(&state, "ScribeForge Project", "Proyecto de ScribeForge"),
            &["scri"],
        )
        .set_title(localized(
            &state,
            "Open ScribeForge Project",
            "Abrir proyecto de ScribeForge",
        ))
        .pick_file();
    Ok(file.map(|p| ensure_scri_extension(&p).to_string_lossy().to_string()))
}

#[tauri::command]
pub fn open_project_at_path(
    state: State<'_, AppState>,
    path: String,
    read_only: Option<bool>,
) -> AppResult<OpenProjectResult> {
    let path = ensure_scri_extension(&PathBuf::from(path));
    open_project_internal(&state, &path, read_only.unwrap_or(false))
}

// ---------------------------------------------------------------------------
// Create project
// ---------------------------------------------------------------------------

#[derive(Debug, Clone, Deserialize)]
pub struct CreateProjectArgs {
    pub name: String,
    pub template_id: String,
    /// Directory where the new `.scri` file should be created.
    pub directory: String,
    #[serde(default)]
    pub author: Option<String>,
}

#[tauri::command]
pub fn create_project(
    state: State<'_, AppState>,
    args: CreateProjectArgs,
) -> AppResult<OpenProjectResult> {
    validate_project_name(&args.name)?;

    let dir = PathBuf::from(&args.directory);
    if !dir.exists() {
        fs::create_dir_all(&dir)?;
    }
    if !dir.is_dir() {
        return Err(AppError::PathNotAllowed(format!(
            "not a directory: {}",
            dir.display()
        )));
    }

    let target = ensure_scri_extension(&dir.join(&args.name));
    if target.exists() {
        // Refuse to overwrite silently; the frontend prompts the user before
        // calling create_project with an existing target path.
        return Err(AppError::InvalidName(format!(
            "a file already exists at {}",
            target.display()
        )));
    }

    let template = find_template(&args.template_id)
        .ok_or_else(|| AppError::TemplateNotFound(args.template_id.clone()))?;
    if template.name.is_empty() {
        return Err(AppError::TemplateNotFound(args.template_id.clone()));
    }

    let project =
        build_project_from_template(&args.template_id, args.name.clone(), args.author.clone())?;

    // Write the file. If anything fails, attempt to clean up the partial file
    // so we never leave a half-written project behind.
    if let Err(e) = write_project_to_path(&project, &target) {
        let _ = fs::remove_file(&target);
        return Err(e);
    }

    // Re-open to validate round-trip.
    open_project_internal(&state, &target, false)
}

// ---------------------------------------------------------------------------
// Import from Scrivener
// ---------------------------------------------------------------------------

/// A Scrivener project chosen for import.
#[derive(Debug, Clone, Serialize)]
pub struct ScrivenerSource {
    /// The `.scrivx` file inside the `.scriv` folder.
    pub path: String,
    /// Suggested name for the new project.
    pub name: String,
}

/// Let the user pick a Scrivener project: the `.scriv` folder (or the folder
/// holding it).
#[tauri::command]
pub fn pick_scrivener_project(state: State<'_, AppState>) -> AppResult<Option<ScrivenerSource>> {
    let Some(dir) = rfd::FileDialog::new()
        .set_title(localized(
            &state,
            "Choose the Scrivener project (.scriv folder)",
            "Elige el proyecto de Scrivener (carpeta .scriv)",
        ))
        .pick_folder()
    else {
        return Ok(None);
    };
    let scrivx = crate::import::scrivener::find_scrivx(&dir)?;
    Ok(Some(ScrivenerSource {
        name: crate::import::scrivener::project_name(&scrivx),
        path: scrivx.to_string_lossy().to_string(),
    }))
}

#[derive(Debug, Clone, Deserialize)]
pub struct ImportScrivenerArgs {
    /// `ScrivenerSource::path`.
    pub source: String,
    pub name: String,
    /// Directory where the new `.scri` file is created.
    pub directory: String,
}

#[derive(Debug, Clone, Serialize)]
pub struct ImportScrivenerResult {
    pub opened: OpenProjectResult,
    pub summary: crate::import::scrivener::ImportSummary,
}

/// Turn a Scrivener project into a new `.scri` file and open it. The
/// Scrivener project is only read.
#[tauri::command]
pub fn import_scrivener(
    state: State<'_, AppState>,
    args: ImportScrivenerArgs,
) -> AppResult<ImportScrivenerResult> {
    validate_project_name(&args.name)?;
    let dir = PathBuf::from(&args.directory);
    fs::create_dir_all(&dir)?;
    let target = ensure_scri_extension(&dir.join(args.name.trim()));
    if target.exists() {
        return Err(AppError::InvalidName(format!(
            "a file already exists at {}",
            target.display()
        )));
    }
    let scrivx = crate::import::scrivener::find_scrivx(Path::new(&args.source))?;
    let (project, summary) =
        crate::import::scrivener::import(&scrivx, args.name.trim().to_string(), None)?;
    if let Err(e) = write_project_to_path(&project, &target) {
        let _ = fs::remove_file(&target);
        return Err(e);
    }
    let opened = open_project_internal(&state, &target, false)?;
    Ok(ImportScrivenerResult { opened, summary })
}

// `fs` shorthand used in a couple of commands.

// ---------------------------------------------------------------------------
// Directory picker (native, via rfd)
// ---------------------------------------------------------------------------

#[tauri::command]
pub fn pick_directory(title: Option<String>) -> AppResult<Option<String>> {
    let mut dialog = rfd::FileDialog::new();
    if let Some(t) = title {
        dialog = dialog.set_title(&t);
    }
    let picked = dialog.pick_folder();
    Ok(picked.map(|p| p.to_string_lossy().to_string()))
}

/// Native save-file dialog used by "Save As".
#[tauri::command]
pub fn pick_save_file(
    state: State<'_, AppState>,
    title: Option<String>,
    file_name: Option<String>,
) -> AppResult<Option<String>> {
    let mut dialog = rfd::FileDialog::new().add_filter(
        localized(&state, "ScribeForge Project", "Proyecto de ScribeForge"),
        &["scri"],
    );
    if let Some(t) = title {
        dialog = dialog.set_title(&t);
    }
    if let Some(name) = file_name {
        dialog = dialog.set_file_name(&name);
    }
    let picked = dialog.save_file();
    Ok(picked.map(|p| p.to_string_lossy().to_string()))
}

/// Default location for new projects: `<Documents>/ScribeForge`.
#[tauri::command]
pub fn get_default_project_dir(state: State<'_, AppState>) -> AppResult<String> {
    let chosen = state.settings.read().default_project_dir.clone();
    if !chosen.is_empty() {
        return Ok(chosen);
    }
    let base = dirs::document_dir()
        .or_else(dirs::home_dir)
        .ok_or_else(|| AppError::Other("no documents directory available".into()))?;
    let dir = base.join("ScribeForge");
    Ok(dir.to_string_lossy().to_string())
}

/// Pre-check used by the create dialog to warn before submitting.
#[tauri::command]
pub fn project_path_exists(directory: String, name: String) -> AppResult<bool> {
    let target = ensure_scri_extension(&PathBuf::from(directory).join(name));
    Ok(target.exists())
}
