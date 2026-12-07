/// Typewriter mode: keeps the line being written at mid-height of the
/// scrolling area. Skipped right after a click, so clicking a line does not
/// make the text jump.

import { useCallback, useEffect, useRef, type RefObject } from "react";
import type { Editor } from "@tiptap/core";

/** The nearest element that scrolls vertically (the editor host itself in
 *  the normal view, the Scrivenings list or composition page otherwise). */
function scrollParent(el: HTMLElement | null): HTMLElement | null {
    let cur = el;
    while (cur) {
        const oy = getComputedStyle(cur).overflowY;
        if ((oy === "auto" || oy === "scroll") && cur.scrollHeight > cur.clientHeight) return cur;
        cur = cur.parentElement;
    }
    return null;
}

export function useTypewriter(
    enabled: boolean,
    getEditor: () => Editor | null,
    hostRef: RefObject<HTMLDivElement>,
    pointerAtRef: RefObject<number>,
) {
    const enabledRef = useRef(enabled);
    enabledRef.current = enabled;

    const centerCaret = useCallback(() => {
        const editor = getEditor();
        if (!enabledRef.current || !editor || !editor.isFocused) return;
        if (Date.now() - (pointerAtRef.current ?? 0) < 400) return;
        const scroller = scrollParent(hostRef.current);
        if (!scroller) return;
        let coords: { top: number; bottom: number };
        try {
            coords = editor.view.coordsAtPos(editor.state.selection.head);
        } catch {
            return;
        }
        const rect = scroller.getBoundingClientRect();
        const delta = (coords.top + coords.bottom) / 2 - (rect.top + rect.height / 2);
        if (Math.abs(delta) > 1) scroller.scrollTop += delta;
    }, [getEditor, hostRef, pointerAtRef]);

    // Turning typewriter mode on centres the current line at once.
    useEffect(() => {
        if (enabled) requestAnimationFrame(centerCaret);
    }, [enabled, centerCaret]);

    return centerCaret;
}
