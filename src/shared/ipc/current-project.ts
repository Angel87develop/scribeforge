/// The open project: saving, closing and its dirty state.
///
/// Mirrors `src-tauri/src/commands/current_project.rs`.

import { invoke } from "@tauri-apps/api/core";
import type { DocumentMetaDto } from "./documents";
import type { OpenProjectResult } from "./projects";

export interface CurrentProjectDto {
    path: string;
    project_id: string;
    name: string;
    author: string | null;
    binder: DocumentMetaDto[];
    word_count: number;
    dirty: boolean;
    /** Design of new scene breaks; empty for the basic line. */
    scene_break: string;
}

export const currentProjectApi = {
    getCurrentProject: (): Promise<CurrentProjectDto> =>
        invoke("get_current_project"),
    saveCurrentProject: (): Promise<void> => invoke("save_current_project"),
    autosaveProject: (): Promise<boolean> => invoke("autosave_project"),
    saveProjectAs: (path: string): Promise<OpenProjectResult> =>
        invoke("save_project_as", { path }),
    isProjectDirty: (): Promise<boolean> => invoke("is_project_dirty"),
    /** Saves pending changes first; rejects with EXTERNAL_CHANGE when another
     *  computer saved the project meanwhile (the project stays open). */
    closeProject: (): Promise<void> => invoke("close_project"),
};
