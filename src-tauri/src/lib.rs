//! ScribeForge application entry point.
//!
//! Wires the Tauri runtime, registers the command surface and shared state,
//! and installs the global error logger.

pub mod artwork;
pub mod atlas;
pub mod book;
pub mod characters;
mod commands;
pub mod compile;
pub mod cover;
pub mod errors;
pub mod fonts;
pub mod format_profiles;
pub mod import;
pub mod organization;
pub mod places;
pub mod project;
pub mod quotes;
pub mod relationships;
pub mod scene_breaks;
pub mod settings;
pub mod sheets;
mod state;
pub mod storage;
pub mod sync;
pub mod templates;
pub mod updates;
pub mod writing;

use state::AppState;
use tauri::Manager;
use updates::Updates;

/// The interface is drawn by WebView2, which comes with Windows 11 and with
/// nearly every Windows 10. The installers bring it when it is not there, but
/// the Microsoft Store does not, and without this word nothing would open.
#[cfg(windows)]
fn tell_what_is_missing() {
    #[link(name = "kernel32")]
    extern "system" {
        fn GetUserDefaultUILanguage() -> u16;
    }
    const SPANISH: u16 = 0x0a;
    const ADDRESS: &str = "https://go.microsoft.com/fwlink/p/?LinkId=2124703";
    // In the language of Windows: nobody has chosen another one yet.
    let text = match unsafe { GetUserDefaultUILanguage() } & 0x3ff {
        SPANISH => format!("ScribeForge necesita Microsoft Edge WebView2, que no está en este ordenador. Es gratuito. Instálalo y vuelve a abrir ScribeForge:\n\n{ADDRESS}"),
        _ => format!("ScribeForge needs Microsoft Edge WebView2, which is not on this computer. It is free. Install it and open ScribeForge again:\n\n{ADDRESS}"),
    };
    log::error!("WebView2 is not installed");
    rfd::MessageDialog::new().set_level(rfd::MessageLevel::Error).set_title("ScribeForge").set_description(text).show();
}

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

    #[cfg(windows)]
    if tauri::webview_version().is_err() {
        return tell_what_is_missing();
    }

    updates::install::others::say_open();
    tauri::Builder::default()
        .manage(app_state)
        .manage(Updates::init())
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
            commands::book::get_book,
            commands::book::save_book,
            commands::book::lay_out_book,
            commands::book::list_fonts,
            commands::cover::get_cover,
            commands::cover::save_cover,
            commands::cover::set_cover_front,
            commands::cover::fonts_for_print,
            commands::cover::export_cover,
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
            commands::sheets::get_sheets,
            commands::sheets::save_sheet_type,
            commands::sheets::delete_sheet_type,
            commands::sheets::update_sheet_look,
            commands::sheets::set_sheet_field,
            commands::relationships::get_relationship_map,
            commands::relationships::list_relationships,
            commands::relationships::save_relationship_map,
            commands::relationships::export_relationship_map,
            commands::atlas::get_atlas,
            commands::atlas::save_world_map,
            commands::atlas::delete_world_map,
            commands::atlas::save_travel_rules,
            commands::atlas::export_world_map,
            commands::updates::get_update_status,
            commands::updates::check_for_updates,
            commands::updates::fetch_update,
            commands::updates::stop_update,
            commands::updates::install_update,
            commands::updates::update_on_exit,
            commands::updates::skip_update,
            commands::updates::forget_update,
            commands::preferences::quit_app,
        ])
        .build(tauri::generate_context!())
        .expect("error while running ScribeForge")
        .run(|app, event| {
            if let tauri::RunEvent::Exit = event {
                commands::updates::install_on_exit(&app.state::<Updates>());
            }
        });
}
