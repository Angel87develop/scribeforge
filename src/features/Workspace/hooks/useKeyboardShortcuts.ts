/// Global keyboard shortcuts of the workspace (Ctrl+S, Ctrl+N, Ctrl+F, ...).
/// Plain Ctrl+B / Ctrl+I are left to the editor (bold and italic), and all of
/// them to a map of the story, to the book or to its cover, while it is open.

import { useEffect } from "react";
import type { MenuAction } from "../MenuBar";

export function useKeyboardShortcuts(action: (a: MenuAction) => void, compositionOpen: boolean, covered: boolean) {
    useEffect(() => {
        if (covered) return;
        function onKey(e: KeyboardEvent) {
            if (e.key === "F11" && !compositionOpen) {
                e.preventDefault();
                action("composition-mode");
                return;
            }
            if (e.key === "F8" && !compositionOpen) {
                e.preventDefault();
                action(e.shiftKey ? "book-beside" : "book-view");
                return;
            }
            if (e.key === "F9" && !compositionOpen) {
                e.preventDefault();
                action("cover");
                return;
            }
            if (!(e.ctrlKey || e.metaKey)) return;
            const key = e.key.toLowerCase();
            // Shortcuts that fire whether or not Shift is held.
            const any: Record<string, MenuAction> = {
                s: "save",
                o: "open-project",
                f: "find",
                h: "find-replace",
                "5": "take-snapshot",
                ",": "preferences",
            };
            // Shortcuts that need Shift.
            const shifted: Record<string, MenuAction> = {
                m: "add-comment",
                t: "toggle-typewriter",
                l: "timeline",
                g: "relationship-map",
                k: "place-map",
                a: "world-map",
                y: "family-tree",
                e: "sheets",
                b: "toggle-binder",
                i: "toggle-inspector",
                d: "duplicate",
                p: "compile",
            };
            if (key === "n" && !e.shiftKey) {
                e.preventDefault();
                action("new-document");
                return;
            }
            if (any[key]) {
                e.preventDefault();
                action(any[key]);
                return;
            }
            if (e.shiftKey && shifted[key]) {
                e.preventDefault();
                action(shifted[key]);
            }
        }
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [action, compositionOpen, covered]);
}
