/// Sends the editor's content to the parent after a pause in typing (800 ms),
/// and right away when asked. Only edits are pushed: an editor that did not
/// change never writes its copy back.

import { useCallback, useRef, type MutableRefObject } from "react";
import type { Editor } from "@tiptap/core";
import type { RichDoc } from "../../../shared/ipc";
import { countWordsRich, pmToRichDoc } from "../RichDocConversion";

export function useDebouncedPush(
    editorRef: MutableRefObject<Editor | null>,
    onContentChanged: (doc: RichDoc, wordCount: number) => void,
) {
    const onChangedRef = useRef(onContentChanged);
    onChangedRef.current = onContentChanged;
    const debounceRef = useRef<number | null>(null);
    const dirtyRef = useRef(false);

    /** Push the pending content now (or nothing when there is none). */
    const pushNow = useCallback(() => {
        const editor = editorRef.current;
        if (debounceRef.current !== null) {
            window.clearTimeout(debounceRef.current);
            debounceRef.current = null;
        }
        if (!editor || !dirtyRef.current) return;
        dirtyRef.current = false;
        const rich = pmToRichDoc(editor.getJSON());
        onChangedRef.current(rich, countWordsRich(rich));
    }, [editorRef]);

    /** Called on every edit: the push waits until typing pauses. */
    const schedulePush = useCallback(() => {
        dirtyRef.current = true;
        if (debounceRef.current !== null) window.clearTimeout(debounceRef.current);
        debounceRef.current = window.setTimeout(pushNow, 800);
    }, [pushNow]);

    return { pushNow, schedulePush };
}
