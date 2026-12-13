//! Tauri command surface exposed to the frontend, grouped by use case.
//!
//! Each submodule owns one part of what the user can do. The functions are
//! registered in `lib.rs` by their full path (for example
//! `commands::projects::list_templates`). All commands return `AppResult<T>`;
//! Tauri serialises `AppError` into a string for the frontend.

pub mod backups;
pub mod characters;
mod common;
pub mod compile;
pub mod current_project;
pub mod documents;
pub mod images;
pub mod organization;
pub mod places;
pub mod preferences;
pub mod projects;
pub mod relationships;
pub mod scene_breaks;
pub mod search;
pub mod snapshots;
pub mod spelling;
pub mod sync;
pub mod text_images;
pub mod writing;
