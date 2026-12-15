/// Application preferences, the wallpaper and quitting.
///
/// Mirrors `src-tauri/src/commands/preferences.rs`.

import { invoke } from "@tauri-apps/api/core";
import type { PageSize } from "./compile";

/** Mirrors `commands::PreferencesDto` / `settings.rs` in Rust. */
export interface Preferences {
    general: {
        language: string;
        /** "auto" takes the colours from the wallpaper. */
        theme: "light" | "dark" | "system" | "auto";
        open_last_project_on_start: boolean;
        confirm_deletions: boolean;
        recent_max: number;
    };
    editor: {
        font_family: string;
        font_size: number;
        line_height: number;
        text_width_px: number;
        show_ruler: boolean;
        typewriter_mode: boolean;
        /** "auto": « » with the interface in Spanish, “ ” in English. */
        smart_quotes: "auto" | "angular" | "curly" | "off";
        smart_ellipsis: boolean;
        dialogue_dash: boolean;
    };
    appearance: {
        show_toolbar: boolean;
        show_binder: boolean;
        show_inspector: boolean;
        density: string;
        wallpaper: {
            /** Stored image (see `setWallpaper`); empty means none. */
            file: string;
            /** How much of the image shows through, 0 to 1. */
            visibility: number;
            /** Opacity of the panels over the image, 0.3 to 1. */
            panel_opacity: number;
            blur_px: number;
        };
    };
    saving: {
        autosave: boolean;
        autosave_interval_secs: number;
        backup_count: number;
        backup_on_close: boolean;
    };
    composition: {
        background: string;
        page_color: string;
        text_color: string;
        page_width_px: number;
        font_size: number;
        page_opacity: number;
        /** Show the wallpaper behind the page. */
        use_wallpaper: boolean;
    };
    format: FormatSettings;
    sync: {
        /** This computer's random id; never changed from the interface. */
        device_id: string;
        device_name: string;
        warn_open_elsewhere: boolean;
        auto_reload: boolean;
    };
    updates: {
        /** Look for a new version once a day and download it. */
        automatic: boolean;
        /** These two are kept by the program; changes to them are ignored. */
        last_check: string | null;
        skipped: string;
    };
    /** Where new projects go; empty means Documents/ScribeForge. */
    default_project_dir: string;
}

/** Mirrors `format_profiles::FormatProfile` in Rust. */
export interface FormatProfile {
    font_family: string;
    font_size_pt: number;
    alignment: "left" | "justify";
    /** Word-processor multiple (1.0 single, 2.0 double). */
    line_height: number;
    first_line_indent_cm: number;
    space_before_pt: number;
    space_after_pt: number;
    no_indent_after_heading: boolean;
    /** Only used when compiling. */
    export: {
        page_size: PageSize;
        margin_cm: number;
        inner_margin_cm: number;
        chapter_start: "new_page" | "continuous";
        /** Empty = blank line. */
        scene_separator: string;
        /** 0 = automatic. */
        chapter_title_size_pt: number;
        page_numbers: boolean;
        header_text: string;
    };
}

/** Mirrors `format_profiles::FormatSettings` in Rust. */
export interface FormatSettings {
    active_profile: string;
    /** Customised profiles by id; untouched profiles are absent. */
    custom: Record<string, FormatProfile>;
}

/** Mirrors `format_profiles::BuiltinProfile` in Rust. */
export interface BuiltinFormatProfile {
    id: string;
    name: string;
    description: string;
    profile: FormatProfile;
}

export const preferencesApi = {
    quitApp: (): Promise<void> => invoke("quit_app"),
    getPreferences: (): Promise<Preferences> => invoke("get_preferences"),
    updatePreferences: (prefs: Preferences): Promise<Preferences> =>
        invoke("update_preferences", { prefs }),
    /** Stores the image and returns its name for `appearance.wallpaper.file`. */
    setWallpaper: (dataUrl: string): Promise<string> => invoke("set_wallpaper", { dataUrl }),
    getWallpaper: (file: string): Promise<string> => invoke("get_wallpaper", { file }),
};
