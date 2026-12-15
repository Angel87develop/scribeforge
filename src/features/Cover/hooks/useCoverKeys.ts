/// The keys of the cover, when nothing is being written in a panel.

import { useEffect, useRef } from "react";

interface Keys {
    onNudge: (x: number, y: number) => void;
    onDelete: () => void;
    onCopy: () => void;
    onUndo: () => void;
    onRedo: () => void;
    onZoom: (by: number) => void;
    onFit: () => void;
    onSave: () => void;
    onWrite: () => void;
    /** Lets go what is picked; false when there was nothing. */
    onLeave: () => boolean;
    onClose: () => void;
}

const ARROWS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

export function useCoverKeys(keys: Keys) {
    const now = useRef(keys);
    now.current = keys;
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            const k = now.current;
            const ctrl = e.ctrlKey || e.metaKey;
            const key = e.key.toLowerCase();
            const act = (run: () => void) => {
                e.preventDefault();
                run();
            };
            if (ctrl && key === "s") return act(k.onSave);
            if (ctrl && (key === "+" || key === "=")) return act(() => k.onZoom(1.25));
            if (ctrl && key === "-") return act(() => k.onZoom(0.8));
            if (ctrl && key === "0") return act(k.onFit);
            if (e.key === "F9") return act(k.onClose);
            const at = e.target as Element;
            const writing = at.closest?.("textarea, input:not([type=range]):not([type=checkbox]):not([type=color]), select");
            if (writing) {
                if (e.key === "Escape") act(() => (document.activeElement as HTMLElement | null)?.blur());
                return;
            }
            if (ctrl && key === "z") return act(e.shiftKey ? k.onRedo : k.onUndo);
            if (ctrl && key === "y") return act(k.onRedo);
            if (ctrl && key === "d") return act(k.onCopy);
            if (ctrl || e.altKey) return;
            if (e.key === "Escape") return act(() => !k.onLeave() && k.onClose());
            // The sliders and the buttons of the panels have their own keys.
            if (at.closest?.("input, button, .cv-solid")) return;
            if (e.key === "Delete" || e.key === "Backspace") return act(k.onDelete);
            if (e.key === "Enter") return act(k.onWrite);
            const arrow = ARROWS[e.key];
            if (arrow) act(() => k.onNudge(arrow[0] * (e.shiftKey ? 5 : 0.5), arrow[1] * (e.shiftKey ? 5 : 0.5)));
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, []);
}
