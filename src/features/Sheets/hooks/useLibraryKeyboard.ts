/// The keyboard in the gallery of sheets.

import { useEffect, useRef } from "react";

interface Options {
    onSave: () => void;
    onFind: () => void;
    /** To the sheet before or after. */
    onStep: (by: number) => void;
    onEnter: () => void;
    onEscape: () => void;
    onClose: () => void;
}

const STEPS: Record<string, number | undefined> = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 };

const isField = (target: EventTarget | null) => target instanceof Element && !!target.closest('textarea, select, input:not([type="checkbox"])');

export function useLibraryKeyboard(options: Options) {
    const latest = useRef(options);
    latest.current = options;

    useEffect(() => {
        const onKeyDown = (e: KeyboardEvent) => {
            const o = latest.current;
            // A dialog has the keyboard.
            if (document.querySelector(".overlay-root")) return;
            const key = e.key.toLowerCase();
            const ctrl = e.ctrlKey || e.metaKey;
            const run = (what: () => void) => {
                e.preventDefault();
                what();
            };
            if (ctrl && key === "s") return run(o.onSave);
            if (ctrl && key === "f") return run(o.onFind);
            if (ctrl && e.shiftKey && key === "e") return run(o.onClose);
            if (isField(e.target)) {
                if (e.key === "Escape") run(() => (e.target as HTMLElement).blur());
                return;
            }
            if (e.key === "Escape") return run(o.onEscape);
            if (ctrl || e.altKey) return;
            const by = STEPS[e.key];
            if (by) return run(() => o.onStep(by));
            // On any other button it presses it.
            if (e.key === "Enter" && !(e.target as Element).closest?.("button:not([data-sheet])")) run(o.onEnter);
        };
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, []);
}
