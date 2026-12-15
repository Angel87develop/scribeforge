/// The keys of the book view, when nothing is being written in it.

import { useEffect, useRef } from "react";

interface Keys {
    onTurn: (by: number) => void;
    onFirst: () => void;
    onLast: () => void;
    onZoom: (by: number) => void;
    onFit: () => void;
    onSave: () => void;
    onClose: () => void;
}

export function useBookKeyboard(keys: Keys) {
    const now = useRef(keys);
    now.current = keys;
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            const k = now.current;
            const ctrl = e.ctrlKey || e.metaKey;
            const act = (run: () => void) => {
                e.preventDefault();
                run();
            };
            if (ctrl && e.key.toLowerCase() === "s") return act(k.onSave);
            if (ctrl && (e.key === "+" || e.key === "=")) return act(() => k.onZoom(1));
            if (ctrl && e.key === "-") return act(() => k.onZoom(-1));
            if (ctrl && e.key === "0") return act(k.onFit);
            if (e.key === "F8") return act(k.onClose);
            if (ctrl || e.altKey) return;
            if ((e.target as Element).closest?.("input, select, textarea")) {
                if (e.key === "Escape") act(() => (document.activeElement as HTMLElement | null)?.blur());
                return;
            }
            switch (e.key) {
                case "ArrowRight":
                case "PageDown":
                    return act(() => k.onTurn(1));
                case "ArrowLeft":
                case "PageUp":
                    return act(() => k.onTurn(-1));
                case " ":
                    return act(() => k.onTurn(e.shiftKey ? -1 : 1));
                case "Home":
                    return act(k.onFirst);
                case "End":
                    return act(k.onLast);
                case "Escape":
                    return act(k.onClose);
            }
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, []);
}
