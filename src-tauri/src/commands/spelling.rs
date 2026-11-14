//! Spelling: language, personal dictionary, spell check and suggestions.

use serde::Serialize;
use tauri::State;

use crate::errors::{AppError, AppResult};
use crate::state::AppState;

// ---------------------------------------------------------------------------
// Spelling
// ---------------------------------------------------------------------------

#[derive(Debug, Clone, Serialize)]
pub struct SpellingDto {
    /// "es", "en", "es,en" or "off".
    pub language: String,
    pub dictionary: Vec<String>,
}

fn spelling_of(p: &crate::project::model::Project) -> SpellingDto {
    SpellingDto {
        language: p.manifest.config.spell_language.clone(),
        dictionary: p.dictionary.iter().cloned().collect(),
    }
}

#[tauri::command]
pub fn get_spelling(state: State<'_, AppState>) -> AppResult<SpellingDto> {
    state.with_project(|p| Ok(spelling_of(p)))
}

#[tauri::command]
pub fn set_spell_language(state: State<'_, AppState>, language: String) -> AppResult<SpellingDto> {
    let language = crate::writing::spelling::normalize_setting(&language);
    state.mutate_project(|p| {
        p.manifest.config.spell_language = language;
        p.touch();
        Ok(spelling_of(p))
    })
}

#[tauri::command]
pub fn add_to_dictionary(state: State<'_, AppState>, word: String) -> AppResult<SpellingDto> {
    let entry = crate::writing::spelling::personal_entry(&word)
        .ok_or_else(|| AppError::InvalidName(format!("cannot add {word:?} to the dictionary")))?;
    state.mutate_project(|p| {
        p.dictionary.insert(entry);
        p.touch();
        Ok(spelling_of(p))
    })
}

#[tauri::command]
pub fn remove_from_dictionary(state: State<'_, AppState>, word: String) -> AppResult<SpellingDto> {
    state.mutate_project(|p| {
        p.dictionary.remove(&word);
        p.touch();
        Ok(spelling_of(p))
    })
}

/// The misspelled words among `words`, using the project's languages and
/// personal dictionary.
#[tauri::command]
pub async fn spell_check(state: State<'_, AppState>, words: Vec<String>) -> AppResult<Vec<String>> {
    let (language, personal) = state.with_project(|p| {
        Ok((
            p.manifest.config.spell_language.clone(),
            p.dictionary.clone(),
        ))
    })?;
    // Loading a dictionary the first time takes a moment; keep it off the
    // main thread.
    tauri::async_runtime::spawn_blocking(move || {
        crate::writing::spelling::misspelled(&language, &personal, &words)
    })
    .await
    .map_err(|e| AppError::Other(e.to_string()))
}

#[tauri::command]
pub async fn spell_suggest(state: State<'_, AppState>, word: String) -> AppResult<Vec<String>> {
    let language = state.with_project(|p| Ok(p.manifest.config.spell_language.clone()))?;
    tauri::async_runtime::spawn_blocking(move || {
        crate::writing::spelling::suggest(&language, &word, 8)
    })
    .await
    .map_err(|e| AppError::Other(e.to_string()))
}
