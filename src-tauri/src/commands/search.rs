//! Search: project-wide search, find and replace.

use serde::Serialize;
use tauri::State;
use uuid::Uuid;

use crate::errors::{AppError, AppResult};
use crate::state::AppState;
use crate::writing::replace::{FindOptions, FindResult, ReplaceResult};

use super::common::*;

// ---------------------------------------------------------------------------
// Project search
// ---------------------------------------------------------------------------

#[derive(Debug, Clone, Serialize)]
pub struct SearchHitDto {
    pub document_id: String,
    pub title: String,
    pub kind: String,
    pub in_trash: bool,
    /// Plain-text excerpt around the first match, or "" for title-only hits.
    pub excerpt: String,
    /// Where the hit was found: "title", "content", "synopsis", "notes".
    pub field: String,
}

/// Case-insensitive substring search across titles, content, synopsis and
/// notes. Trash is excluded.
#[tauri::command]
pub fn search_project(state: State<'_, AppState>, query: String) -> AppResult<Vec<SearchHitDto>> {
    let q = query.trim().to_lowercase();
    if q.is_empty() {
        return Ok(Vec::new());
    }
    state.with_project(|p| {
        let mut hits = Vec::new();
        for d in p.documents.values() {
            if p.in_trash(d.id) {
                continue;
            }
            let title_hit = d.title.to_lowercase().contains(&q);
            let synopsis_hit = d.synopsis.to_lowercase().contains(&q);
            let notes_hit = d.notes.to_lowercase().contains(&q);
            let plain = d.content.plain_text();
            let content_hit = plain.to_lowercase().contains(&q);

            if !title_hit && !synopsis_hit && !notes_hit && !content_hit {
                continue;
            }

            let (field, excerpt) = if title_hit {
                ("title".to_string(), String::new())
            } else if content_hit {
                let lower = plain.to_lowercase();
                let pos = lower.find(&q).unwrap_or(0);
                let start = pos.saturating_sub(40);
                let end = (pos + q.len() + 60).min(plain.len());
                (
                    "content".to_string(),
                    format!("…{}…", &plain[start..end].replace('\n', " ")),
                )
            } else if synopsis_hit {
                (
                    "synopsis".to_string(),
                    d.synopsis.chars().take(140).collect(),
                )
            } else {
                ("notes".to_string(), d.notes.chars().take(140).collect())
            };

            hits.push(SearchHitDto {
                document_id: d.id.to_string(),
                title: d.title.clone(),
                kind: format!("{:?}", d.kind).to_lowercase(),
                in_trash: false,
                excerpt,
                field,
            });
        }
        // Sort by title for stable UX.
        hits.sort_by(|a, b| a.title.to_lowercase().cmp(&b.title.to_lowercase()));
        Ok(hits)
    })
}

// ---------------------------------------------------------------------------
// Find and replace
// ---------------------------------------------------------------------------

/// Every match of the search in the project (Trash excluded). With a
/// replacement, each match also shows what it would become.
#[tauri::command]
pub fn find_in_project(
    state: State<'_, AppState>,
    options: FindOptions,
    replacement: Option<String>,
) -> AppResult<FindResult> {
    state.with_project(|p| {
        crate::writing::replace::find(p, &options, replacement.as_deref()).map_err(AppError::Other)
    })
}

/// Replace the matches whose ids are listed in `ids` (every match when
/// `ids` is null). Each document whose text changes gets a snapshot first,
/// so the replacement can be undone.
#[tauri::command]
pub fn replace_in_project(
    state: State<'_, AppState>,
    options: FindOptions,
    replacement: String,
    ids: Option<Vec<String>>,
) -> AppResult<ReplaceResult> {
    let selected: Option<std::collections::HashSet<String>> = ids.map(|v| v.into_iter().collect());
    state.mutate_project(|p| {
        let found = crate::writing::replace::find(p, &options, None).map_err(AppError::Other)?;
        let mut to_snapshot: Vec<Uuid> = found
            .matches
            .iter()
            .filter(|m| m.field == "text")
            .filter(|m| selected.as_ref().map_or(true, |s| s.contains(&m.id)))
            .map(|m| m.document_id)
            .collect();
        to_snapshot.dedup();
        let label: String = options.query.chars().take(40).collect();
        for id in to_snapshot {
            p.take_snapshot(id, &format!("Before replacing \u{201c}{label}\u{201d}"))
                .map_err(tree_err)?;
        }
        crate::writing::replace::replace(p, &options, &replacement, selected.as_ref())
            .map_err(AppError::Other)
    })
}
