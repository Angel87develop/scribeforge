/// Scene breaks.
///
/// Mirrors `src-tauri/src/commands/scene_breaks.rs`.

import { invoke } from "@tauri-apps/api/core";

export const sceneBreakApi = {
    /** The design that new breaks use from now on (`CurrentProjectDto.scene_break`). */
    setSceneBreak: (design: string): Promise<string> => invoke("set_scene_break", { design }),
};
