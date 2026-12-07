/// Global keyboard shortcuts of the workspace (Ctrl+S, Ctrl+N, Ctrl+F, ...).
/// Plain Ctrl+B / Ctrl+I are left to the editor (bold and italic).

import { useEffect } from "react";
import type { MenuAction } from "../MenuBar";

export function useKeyboardShortcuts(action: (a: MenuAction) => void, compositionOpen: boolean) {
    useEffect(() => {
        function onKey(e: KeyboardEvent) {
            if (e.key === "F11" && !compositionOpen) {
                e.preventDefault();
                action("composition-mode");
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
    }, [action, compositionOpen]);
}
