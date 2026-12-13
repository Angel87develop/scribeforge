//! ScribeForge application entry point.
//!
//! Wires the Tauri runtime, registers the command surface and shared state,
//! and installs the global error logger.

pub mod artwork;
pub mod characters;
mod commands;
pub mod compile;
pub mod errors;
pub mod format_profiles;
pub mod import;
pub mod organization;
pub mod places;
pub mod project;
pub mod quotes;
pub mod relationships;
pub mod scene_breaks;
pub mod settings;
mod state;
pub mod storage;
pub mod sync;
pub mod templates;
pub mod writing;

use state::AppState;
use tauri::Manager;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    // Initialise logging early so backend diagnostics are captured to a file
    // in the OS log/temp directory. We never log manuscript contents.
    let _ = env_logger::Builder::from_env(env_logger::Env::default().default_filter_or("info"))
        .format_timestamp_secs()
        .try_init();

    let app_state = AppState::init().unwrap_or_else(|e| {
        log::error!("Failed to initialise application state: {e}");
        AppState::default()
    });

    tauri::Builder::default()
        .manage(app_state)
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::CloseRequested { .. } = event {
                log::info!("Window '{}' close requested", window.label());
                // Save and tell other computers the project is closed here.
                window.state::<AppState>().release_on_exit();
            }
        })
        .invoke_handler(tauri::generate_handler![
            commands::projects::list_categories,
            commands::projects::list_templates,
            commands::projects::get_template_preview,
            commands::projects::list_recent_projects,
            commands::projects::remove_recent_project,
            commands::projects::pick_project_file,
            commands::projects::pick_scrivener_project,
            commands::projects::import_scrivener,
            commands::sync::check_project_open,
            commands::sync::list_conflict_copies,
            commands::sync::get_sync_status,
            commands::sync::sync_poll,
            commands::sync::reload_from_disk,
            commands::sync::get_sync_conflict,
            commands::sync::sync_conflict_diff,
            commands::sync::resolve_sync_conflict,
            commands::sync::cancel_sync_conflict,
            commands::sync::trash_conflict_copy,
            commands::sync::sync_take_over,
            commands::text_images::add_text_image,
            commands::text_images::get_text_image,
            commands::backups::list_local_backups,
            commands::backups::restore_local_backup,
            commands::projects::open_project_at_path,
            commands::projects::create_project,
            commands::current_project::get_current_project,
            commands::documents::get_document,
            commands::current_project::save_current_project,
            commands::current_project::autosave_project,
            commands::current_project::save_project_as,
            commands::current_project::close_project,
            commands::current_project::is_project_dirty,
            commands::documents::create_document,
            commands::documents::rename_document,
            commands::documents::duplicate_document,
            commands::documents::move_document,
            commands::documents::move_to_trash,
            commands::documents::restore_from_trash,
            commands::documents::purge_document,
            commands::documents::empty_trash,
            commands::documents::update_document,
            commands::search::search_project,
            commands::images::add_image_attachment,
            commands::images::list_image_attachments,
            commands::images::resize_image_attachment,
            commands::images::remove_image_attachment,
            commands::images::export_image_attachment,
            commands::projects::pick_directory,
            commands::projects::get_default_project_dir,
            commands::projects::project_path_exists,
            commands::projects::pick_save_file,
            commands::compile::list_compile_presets,
            commands::compile::list_format_profiles,
            commands::compile::compile_project,
            commands::compile::compile_preview,
            commands::preferences::get_preferences,
            commands::preferences::update_preferences,
            commands::preferences::set_wallpaper,
            commands::preferences::get_wallpaper,
            commands::writing::get_writing_goals,
            commands::writing::set_writing_goals,
            commands::writing::reset_writing_session,
            commands::writing::get_writing_stats,
            commands::snapshots::create_snapshot,
            commands::snapshots::list_snapshots,
            commands::snapshots::get_snapshot,
            commands::snapshots::rename_snapshot,
            commands::snapshots::delete_snapshot,
            commands::snapshots::restore_snapshot,
            commands::snapshots::diff_snapshot,
            commands::spelling::get_spelling,
            commands::spelling::set_spell_language,
            commands::spelling::add_to_dictionary,
            commands::spelling::remove_from_dictionary,
            commands::spelling::spell_check,
            commands::spelling::spell_suggest,
            commands::search::find_in_project,
            commands::search::replace_in_project,
            commands::organization::get_organization,
            commands::organization::set_organization,
            commands::organization::list_collections,
            commands::organization::save_collection,
            commands::organization::delete_collection,
            commands::organization::move_collection,
            commands::organization::add_to_collection,
            commands::organization::remove_from_collection,
            commands::organization::collection_items,
            commands::organization::get_links,
            commands::organization::get_timeline,
            commands::organization::save_timeline_event,
            commands::organization::delete_timeline_event,
            commands::organization::reset_card_positions,
            commands::scene_breaks::set_scene_break,
            commands::characters::list_characters,
            commands::characters::update_character,
            commands::characters::get_character_portrait,
            commands::places::list_places,
            commands::places::update_place,
            commands::relationships::get_relationship_map,
            commands::relationships::list_relationships,
            commands::relationships::save_relationship_map,
            commands::relationships::export_relationship_map,
            commands::preferences::quit_app,
        ])
        .run(tauri::generate_context!())
        .expect("error while running ScribeForge");
}
