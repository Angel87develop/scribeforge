/// The keyboard of an open map.

import { useEffect, useRef } from "react";
import { resizeBrush } from "../components/Stage";
import { duplicate } from "../components/SelectionPanel";
import { TOOLS } from "../components/ToolRail";
import type { MapEditor } from "../editor/MapEditor";
import * as edit from "../lib/edit";
import type { WorldMap } from "../lib/model";

interface Options {
    onSave: () => void;
    onClose: () => void;
}

/** What was copied, also from another map. */
let copied: Pick<WorldMap, "things" | "labels" | "lines"> | null = null;

export function useMapKeys(editor: MapEditor, options: Options) {
    const latest = useRef(options);
    latest.current = options;

    useEffect(() => {
        const keys: Record<string, () => void> = {
            s: () => latest.current.onSave(),
            z: () => editor.undo(),
            y: () => editor.redo(),
            d: () => duplicate(editor),
            a: () => {
                if (editor.toolId !== "select") editor.use("select");
                const { map } = editor;
                editor.select(new Set([...map.things, ...map.labels, ...map.lines].map((x) => x.id).concat(map.pins.map((pin) => pin.place))));
            },
            c: () => {
                if (editor.selection.size) copied = edit.copiesOf(editor.map, editor.selection);
            },
            x: () => {
                if (!editor.selection.size) return;
                copied = edit.copiesOf(editor.map, editor.selection);
                editor.change((map) => edit.remove(map, editor.selection));
            },
            v: () => {
                if (!copied) return;
                const box: WorldMap = { ...editor.map, ...copied };
                const made = edit.copiesOf(box, new Set([...copied.things, ...copied.labels, ...copied.lines].map((x) => x.id)));
                const ids = new Set([...made.things, ...made.labels, ...made.lines].map((x) => x.id));
                const step = 26 * editor.pixel;
                if (editor.toolId !== "select") editor.use("select");
                editor.change((map) => edit.moveBy(edit.add(map, made), ids, step, step));
                editor.select(ids);
            },
        };
        const nudge: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

        const onKey = (e: KeyboardEvent) => {
            // A dialog is over the map.
            if (document.querySelector(".overlay-root")) return;
            const target = e.target as Element | null;
            const writing = !!target?.closest?.("input:not([type=range]):not([type=checkbox]), textarea, select, [contenteditable]");
            const ctrl = e.ctrlKey || e.metaKey;
            const key = e.key.toLowerCase();
            const take = () => (e.preventDefault(), e.stopPropagation());
            if (ctrl && e.shiftKey && key === "a") return take(), latest.current.onClose();
            if (ctrl && key === "s") return take(), keys.s();
            if (ctrl && key === "z" && e.shiftKey) return take(), editor.redo();
            if (writing) {
                if (e.key === "Escape") take(), (target as HTMLElement).blur();
                return;
            }
            if (ctrl && !e.altKey && keys[key]) return take(), keys[key]();
            if (ctrl || e.altKey) return;
            if (editor.tool.key?.(e)) return take();
            if (e.key === "Escape") {
                take();
                if (editor.tool.cancel?.()) return;
                if (editor.selection.size) return editor.select(edit.NOTHING);
                return editor.use("hand");
            }
            if ((e.key === "Delete" || e.key === "Backspace") && editor.selection.size) {
                take();
                return editor.change((map) => edit.remove(map, editor.selection));
            }
            const step = nudge[e.key];
            if (step) {
                take();
                const far = (e.shiftKey ? 12 : 2) * editor.pixel;
                if (editor.selection.size && !editor.readOnly) return editor.change((map) => edit.moveBy(map, editor.selection, step[0] * far, step[1] * far), "nudge");
                return editor.panBy(-step[0] * 60, -step[1] * 60);
            }
            if (e.key === "+" || e.key === "=") return editor.zoom(1.35);
            if (e.key === "-") return editor.zoom(1 / 1.35);
            if (e.key === "0") return editor.fit();
            if (e.key === "[") return resizeBrush(editor, 1 / 1.2);
            if (e.key === "]") return resizeBrush(editor, 1.2);
            if (key === "x" && editor.toolId === "land") return editor.set("land", { act: editor.settings.land.act === "add" ? "remove" : "add" });
            const tool = TOOLS.find((x) => x.key.toLowerCase() === key);
            if (tool) take(), editor.use(tool.id);
        };
        window.addEventListener("keydown", onKey, true);
        return () => window.removeEventListener("keydown", onKey, true);
    }, [editor]);
}
