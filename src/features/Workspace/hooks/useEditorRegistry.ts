/// The editors open in the workspace (one per split pane, plus composition
/// mode). Lets the workspace flush pending edits before saving, compiling or
/// reloading, and route clipboard and history commands to the focused pane.

import { useCallback, useRef } from "react";
import type { EditorApi } from "../../Editor/editorApi";
import type { TextPlace } from "../../Editor/textPlace";

/** How long a place waits for the editor of its document. */
const PLACE_MS = 4000;

export function useEditorRegistry() {
    const editorApisRef = useRef<Map<string, EditorApi>>(new Map());
    const focusedPaneRef = useRef<string>("primary");
    /** Content saves still on their way to the backend. */
    const pendingSavesRef = useRef<Set<Promise<unknown>>>(new Set());
    /** Stores what the relationship map has pending, while it is open. */
    const flushMapRef = useRef<(() => Promise<void>) | null>(null);

    /** Where the caret goes as soon as the editor of its document is there. */
    const nextPlaceRef = useRef<{ place: TextPlace; asked: number } | null>(null);

    const registerEditorApi = useCallback((paneKey: string, api: EditorApi | null) => {
        if (!api) {
            editorApisRef.current.delete(paneKey);
            return;
        }
        editorApisRef.current.set(paneKey, api);
        const next = nextPlaceRef.current;
        if (next && Date.now() - next.asked > PLACE_MS) nextPlaceRef.current = null;
        else if (next && api.goToPlace(next.place)) nextPlaceRef.current = null;
    }, []);

    const onPaneFocused = useCallback((paneKey: string) => {
        focusedPaneRef.current = paneKey;
    }, []);

    /** Push the pending edits of every editor, and of the map, and wait until
     *  they are stored. */
    const flushEditors = useCallback(async () => {
        editorApisRef.current.forEach((ed) => ed.flush());
        await Promise.allSettled([...pendingSavesRef.current, flushMapRef.current?.()]);
    }, []);

    /** Wait for the text that is already on its way, without sending more. */
    const settled = useCallback(async () => {
        await Promise.allSettled([...pendingSavesRef.current]);
    }, []);

    /** Where the caret is, in the pane that was used last. */
    const getPlace = useCallback((): TextPlace | null => {
        const apis = editorApisRef.current;
        return (apis.get(focusedPaneRef.current) ?? apis.values().next().value)?.getPlace() ?? null;
    }, []);

    /** Go to a place of the text. False when its document has to be opened
     *  first: then the caret goes there once it is. */
    const goToPlace = useCallback((place: TextPlace): boolean => {
        for (const api of editorApisRef.current.values()) if (api.goToPlace(place)) return true;
        nextPlaceRef.current = { place, asked: Date.now() };
        return false;
    }, []);

    return {
        editorApisRef,
        focusedPaneRef,
        pendingSavesRef,
        flushMapRef,
        registerEditorApi,
        onPaneFocused,
        flushEditors,
        settled,
        getPlace,
        goToPlace,
    };
}
