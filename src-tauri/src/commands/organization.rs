//! Organization: labels and statuses, collections, links, timeline and corkboard positions.

use serde::Serialize;
use tauri::State;
use uuid::Uuid;

use crate::errors::{AppError, AppResult};
use crate::organization::collections::{self as collections, Collection};
use crate::organization::labels::{self as labels, Rename};
use crate::organization::timeline::{self as timeline, TimelineEvent};
use crate::project::document::DocumentMetaDto;
use crate::project::manifest::ColorDef;
use crate::state::AppState;

use super::common::*;

// ---------------------------------------------------------------------------
// Labels and statuses
// ---------------------------------------------------------------------------

#[derive(Debug, Clone, Serialize)]
pub struct OrganizationDto {
    pub labels: Vec<ColorDef>,
    pub statuses: Vec<ColorDef>,
}

fn organization_of(p: &crate::project::model::Project) -> OrganizationDto {
    OrganizationDto {
        labels: p.manifest.config.labels.clone(),
        statuses: p.manifest.config.statuses.clone(),
    }
}

#[tauri::command]
pub fn get_organization(state: State<'_, AppState>) -> AppResult<OrganizationDto> {
    state.with_project(|p| Ok(organization_of(p)))
}

/// Store the label and status lists. `renames` carries the entries the user
/// renamed, so documents using the old name follow.
#[tauri::command]
pub fn set_organization(
    state: State<'_, AppState>,
    labels_list: Vec<ColorDef>,
    statuses: Vec<ColorDef>,
    renames: Vec<Rename>,
) -> AppResult<OrganizationDto> {
    state.mutate_project(|p| {
        labels::apply_renames(p, &renames);
        p.manifest.config.labels = labels::clean(labels_list);
        p.manifest.config.statuses = labels::clean(statuses);
        p.touch();
        Ok(organization_of(p))
    })
}

// ---------------------------------------------------------------------------
// Collections
// ---------------------------------------------------------------------------

#[tauri::command]
pub fn list_collections(state: State<'_, AppState>) -> AppResult<Vec<Collection>> {
    state.with_project(|p| Ok(p.collections.clone()))
}

/// Create or update a collection (matched by id).
#[tauri::command]
pub fn save_collection(
    state: State<'_, AppState>,
    collection: Collection,
) -> AppResult<Vec<Collection>> {
    let mut c = collection;
    c.sanitize();
    state.mutate_project(|p| {
        match p.collections.iter_mut().find(|x| x.id == c.id) {
            Some(existing) => *existing = c,
            None => p.collections.push(c),
        }
        p.touch();
        Ok(p.collections.clone())
    })
}

#[tauri::command]
pub fn delete_collection(state: State<'_, AppState>, id: String) -> AppResult<Vec<Collection>> {
    let id = parse_uuid(&id)?;
    state.mutate_project(|p| {
        p.collections.retain(|c| c.id != id);
        p.touch();
        Ok(p.collections.clone())
    })
}

/// Move a collection tab to another position.
#[tauri::command]
pub fn move_collection(
    state: State<'_, AppState>,
    id: String,
    index: usize,
) -> AppResult<Vec<Collection>> {
    let id = parse_uuid(&id)?;
    state.mutate_project(|p| {
        if let Some(pos) = p.collections.iter().position(|c| c.id == id) {
            let c = p.collections.remove(pos);
            let at = index.min(p.collections.len());
            p.collections.insert(at, c);
            p.touch();
        }
        Ok(p.collections.clone())
    })
}

#[tauri::command]
pub fn add_to_collection(
    state: State<'_, AppState>,
    id: String,
    documents: Vec<String>,
) -> AppResult<Vec<Collection>> {
    let id = parse_uuid(&id)?;
    let docs: Vec<Uuid> = documents
        .iter()
        .map(|d| parse_uuid(d))
        .collect::<AppResult<_>>()?;
    state.mutate_project(|p| {
        let c = p
            .collections
            .iter_mut()
            .find(|c| c.id == id)
            .ok_or_else(|| AppError::Other("collection not found".into()))?;
        for d in docs {
            if !c.items.contains(&d) {
                c.items.push(d);
            }
        }
        p.touch();
        Ok(p.collections.clone())
    })
}

#[tauri::command]
pub fn remove_from_collection(
    state: State<'_, AppState>,
    id: String,
    document: String,
) -> AppResult<Vec<Collection>> {
    let id = parse_uuid(&id)?;
    let doc = parse_uuid(&document)?;
    state.mutate_project(|p| {
        if let Some(c) = p.collections.iter_mut().find(|c| c.id == id) {
            c.items.retain(|i| *i != doc);
        }
        p.touch();
        Ok(p.collections.clone())
    })
}

/// The documents a collection shows right now.
#[tauri::command]
pub fn collection_items(state: State<'_, AppState>, id: String) -> AppResult<Vec<DocumentMetaDto>> {
    let id = parse_uuid(&id)?;
    state.with_project(|p| {
        let c = p
            .collections
            .iter()
            .find(|c| c.id == id)
            .ok_or_else(|| AppError::Other("collection not found".into()))?;
        Ok(collections::items(p, c))
    })
}

// ---------------------------------------------------------------------------
// Links
// ---------------------------------------------------------------------------

/// Links written in a document and the documents that link to it.
#[tauri::command]
pub fn get_links(
    state: State<'_, AppState>,
    id: String,
) -> AppResult<crate::organization::links::LinksDto> {
    let id = parse_uuid(&id)?;
    state.with_project(|p| Ok(crate::organization::links::links_of(p, id)))
}

// ---------------------------------------------------------------------------
// Timeline
// ---------------------------------------------------------------------------

/// Every timeline event, in story order.
#[tauri::command]
pub fn get_timeline(state: State<'_, AppState>) -> AppResult<Vec<TimelineEvent>> {
    state.with_project(|p| {
        let mut v = p.timeline.clone();
        timeline::sort(&mut v);
        Ok(v)
    })
}

/// Create or update an event (matched by id). Returns the whole timeline.
#[tauri::command]
pub fn save_timeline_event(
    state: State<'_, AppState>,
    event: TimelineEvent,
) -> AppResult<Vec<TimelineEvent>> {
    let mut e = event;
    e.sanitize();
    state.mutate_project(|p| {
        match p.timeline.iter_mut().find(|x| x.id == e.id) {
            Some(existing) => *existing = e,
            None => p.timeline.push(e),
        }
        p.touch();
        let mut v = p.timeline.clone();
        timeline::sort(&mut v);
        Ok(v)
    })
}

#[tauri::command]
pub fn delete_timeline_event(
    state: State<'_, AppState>,
    id: String,
) -> AppResult<Vec<TimelineEvent>> {
    let id = parse_uuid(&id)?;
    state.mutate_project(|p| {
        p.timeline.retain(|e| e.id != id);
        p.touch();
        let mut v = p.timeline.clone();
        timeline::sort(&mut v);
        Ok(v)
    })
}

// ---------------------------------------------------------------------------
// Corkboard
// ---------------------------------------------------------------------------

/// Forget the freeform positions of a folder's cards (back to grid order).
#[tauri::command]
pub fn reset_card_positions(state: State<'_, AppState>, folder: String) -> AppResult<()> {
    let folder = parse_uuid(&folder)?;
    state.mutate_project(|p| {
        for d in p.documents.values_mut() {
            if d.parent == Some(folder) {
                d.card_pos = None;
            }
        }
        p.touch();
        Ok(())
    })
}
