/// Projects: templates, creating, opening, recent projects and the native pickers.
///
/// Mirrors `src-tauri/src/commands/projects.rs`.

import { invoke } from "@tauri-apps/api/core";

export interface CategoryDto {
    id: string;
    label: string;
    description: string;
}

export interface TemplatePreview {
    id: string;
    name: string;
    category: string;
    description: string;
    preview: string;
    has_starter_content: boolean;
}

export interface RecentProjectDto {
    path: string;
    name: string;
    last_opened: string;
    available: boolean;
}

export interface ManifestJson {
    project_id: string;
    name: string;
    author: string | null;
    format_version: number;
    app_version: string;
    created_at: string;
    modified_at: string;
    template_id: string;
    template_category: string;
}

export interface OpenProjectResult {
    path: string;
    project_id: string;
    manifest: ManifestJson;
}

export interface CreateProjectArgs {
    name: string;
    template_id: string;
    directory: string;
    author?: string | null;
}

/** A Scrivener project chosen for import (`commands::ScrivenerSource`). */
export interface ScrivenerSource {
    /** The `.scrivx` file inside the `.scriv` folder. */
    path: string;
    /** Suggested name for the new project. */
    name: string;
}

/** What an import did (`import::scrivener::ImportSummary`). */
export interface ImportSummary {
    documents: number;
    images: number;
    /** Binder titles of PDFs and other files that were not copied. */
    not_copied: string[];
}

export interface ImportScrivenerArgs {
    source: string;
    name: string;
    directory: string;
}

export const projectApi = {
    listCategories: (): Promise<CategoryDto[]> => invoke("list_categories"),
    listTemplates: (category: string): Promise<TemplatePreview[]> =>
        invoke("list_templates", { category }),
    getTemplatePreview: (templateId: string): Promise<TemplatePreview> =>
        invoke("get_template_preview", { templateId }),
    listRecentProjects: (): Promise<RecentProjectDto[]> =>
        invoke("list_recent_projects"),
    removeRecentProject: (path: string): Promise<void> =>
        invoke("remove_recent_project", { path }),
    pickProjectFile: (): Promise<string | null> => invoke("pick_project_file"),
    openProjectAtPath: (path: string, readOnly = false): Promise<OpenProjectResult> =>
        invoke("open_project_at_path", { path, readOnly }),
    createProject: (args: CreateProjectArgs): Promise<OpenProjectResult> =>
        invoke("create_project", { args }),
    /** Opens a folder dialog; null when cancelled, rejects when no project is there. */
    pickScrivenerProject: (): Promise<ScrivenerSource | null> => invoke("pick_scrivener_project"),
    /** Creates the `.scri` file and opens it. */
    importScrivener: (args: ImportScrivenerArgs): Promise<{ opened: OpenProjectResult; summary: ImportSummary }> =>
        invoke("import_scrivener", { args }),
    pickSaveFile: (title?: string, fileName?: string): Promise<string | null> =>
        invoke("pick_save_file", { title, fileName }),
    pickDirectory: (title?: string): Promise<string | null> =>
        invoke("pick_directory", { title }),
    getDefaultProjectDir: (): Promise<string> => invoke("get_default_project_dir"),
    projectPathExists: (directory: string, name: string): Promise<boolean> =>
        invoke("project_path_exists", { directory, name }),
};
