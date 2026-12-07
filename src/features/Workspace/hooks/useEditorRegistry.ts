/// The editors open in the workspace (one per split pane, plus composition
/// mode). Lets the workspace flush pending edits before saving, compiling or
/// reloading, and route clipboard and history commands to the focused pane.

import { useCallback, useRef } from "react";
import type { EditorApi } from "../../Editor/editorApi";

export function useEditorRegistry() {
    const editorApisRef = useRef<Map<string, EditorApi>>(new Map());
    const focusedPaneRef = useRef<string>("primary");
    /** Content saves still on their way to the backend. */
    const pendingSavesRef = useRef<Set<Promise<unknown>>>(new Set());

    const registerEditorApi = useCallback((paneKey: string, api: EditorApi | null) => {
        if (api) editorApisRef.current.set(paneKey, api);
        else editorApisRef.current.delete(paneKey);
    }, []);

    const onPaneFocused = useCallback((paneKey: string) => {
        focusedPaneRef.current = paneKey;
    }, []);

    /** Push every editor's pending edits and wait until they are stored. */
    const flushEditors = useCallback(async () => {
        editorApisRef.current.forEach((ed) => ed.flush());
        await Promise.allSettled([...pendingSavesRef.current]);
    }, []);

    return { editorApisRef, focusedPaneRef, pendingSavesRef, registerEditorApi, onPaneFocused, flushEditors };
}
