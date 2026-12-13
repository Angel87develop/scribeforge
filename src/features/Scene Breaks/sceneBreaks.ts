/// The design that new scene breaks of the project use: what the shortcut
/// inserts. The workspace provides it, the editors read it.

import { createContext, useContext } from "react";

/** Id of the design; empty for the basic line. */
export const SceneBreakContext = createContext("");

export function useSceneBreak(): string {
    return useContext(SceneBreakContext);
}
