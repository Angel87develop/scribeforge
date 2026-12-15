/// The keyboard on the tree. The arrows go from one relative to the next.

import { useEffect, useRef, type RefObject } from "react";

export type Step = "up" | "down" | "left" | "right";

interface Options {
    canvas: RefObject<HTMLDivElement | null>;
    onSave: () => void;
    onFind: () => void;
    onUndo: () => void;
    onRedo: () => void;
    onStep: (step: Step) => void;
    onEdit: () => void;
    onDelete: () => void;
    onZoom: (factor: number) => void;
    onFit: () => void;
    onEscape: () => void;
    onClose: () => void;
}

const STEPS: Record<string, Step> = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right" };

const isField = (target: EventTarget | null) => target instanceof Element && !!target.closest('textarea, select, input:not([type="checkbox"])');

export function useTreeKeyboard(options: Options) {
    const latest = useRef(options);
    latest.current = options;

    useEffect(() => {
        const onKeyDown = (e: KeyboardEvent) => {
            const o = latest.current;
            // A dialog over the tree has the keyboard.
            if (document.querySelector(".overlay-root")) return;
            const key = e.key.toLowerCase();
            const ctrl = e.ctrlKey || e.metaKey;
            const run = (what: () => void) => {
                e.preventDefault();
                what();
            };
            if (ctrl && key === "s") return run(o.onSave);
            if (ctrl && key === "f") return run(o.onFind);
            if (ctrl && e.shiftKey && key === "y") return run(o.onClose);
            if (isField(e.target)) {
                if (e.key === "Escape") run(() => o.canvas.current?.focus());
                return;
            }
            if (e.key === "Escape") return run(o.onEscape);
            if (key === "0") return run(o.onFit);
            if (key === "+" || (ctrl && key === "=")) return run(() => o.onZoom(1.25));
            if (key === "-") return run(() => o.onZoom(1 / 1.25));
            if (ctrl) {
                if (key === "z") return run(e.shiftKey ? o.onRedo : o.onUndo);
                if (key === "y") return run(o.onRedo);
                return;
            }
            if (e.altKey) return;
            if (STEPS[e.key]) return run(() => o.onStep(STEPS[e.key]));
            // On a button these press it.
            if ((e.target as Element).closest?.("button")) return;
            if (e.key === "Enter") return run(o.onEdit);
            if (e.key === "Delete") return run(o.onDelete);
        };
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, []);
}
