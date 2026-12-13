/// The keyboard on the map, and the clipboard. While something is being
/// written only the keys that save and find work; the rest are for the text.

import { useEffect, useRef, type RefObject } from "react";
import type { MapArrow, MapItem, RelationshipMapDto } from "../../../shared/ipc";
import { copies } from "../lib/changes";
import { around, type Point } from "../lib/geometry";
import type { NewItem } from "../lib/items";
import type { Tool } from "./useGestures";

interface Copied {
    items: MapItem[];
    arrows: MapArrow[];
}

interface Options {
    canvas: RefObject<HTMLDivElement | null>;
    project: string;
    /** The letter that, with Ctrl and Shift, opens and closes this map. */
    closeKey: string;
    data: RelationshipMapDto | null;
    selection: ReadonlySet<string>;
    /** An item is being written in. */
    editing: boolean;
    locked: boolean;
    /** The middle of what is seen, on the map. */
    pointAt: () => Point;
    onSave: () => void;
    onFind: () => void;
    onUndo: () => void;
    onRedo: () => void;
    onTool: (tool: Tool) => void;
    /** The space bar is down: drag to move around. */
    onGrab: (on: boolean) => void;
    onNew: (kind: NewItem) => void;
    onDuplicate: () => void;
    onDelete: () => void;
    onSelect: (ids: ReadonlySet<string>) => void;
    onAll: () => void;
    onNudge: (dx: number, dy: number) => void;
    onZoom: (factor: number) => void;
    onFit: () => void;
    onPaste: (copied: Copied) => void;
    onPasteText: (text: string) => void;
    onImages: (files: File[]) => void;
    onEscape: () => void;
    onClose: () => void;
}

const TOOLS: Record<string, Tool> = { h: "hand", v: "select", p: "draw", e: "erase" };
const NEW: Record<string, NewItem> = { n: "note", t: "text" };
const ARROWS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
const COPIED = "application/x-scribeforge-map";

const isField = (target: EventTarget | null) =>
    target instanceof Element && !!target.closest('textarea, select, input:not([type="checkbox"]):not([type="color"])');

/** A dialog over the map has the keyboard. */
const covered = () => !!document.querySelector(".overlay-root");

export function useMapKeyboard(options: Options) {
    const latest = useRef(options);
    latest.current = options;

    useEffect(() => {
        const onKeyDown = (e: KeyboardEvent) => {
            const o = latest.current;
            if (covered()) return;
            const key = e.key.toLowerCase();
            const ctrl = e.ctrlKey || e.metaKey;
            const run = (what: () => void) => {
                e.preventDefault();
                what();
            };
            if (ctrl && key === "s") return run(o.onSave);
            if (ctrl && key === "f") return run(o.onFind);
            if (ctrl && e.shiftKey && key === o.closeKey) return run(o.onClose);
            if (isField(e.target)) {
                // Out of the field of a panel, back to the map.
                if (e.key === "Escape" && !o.editing) run(() => o.canvas.current?.focus());
                return;
            }
            if (e.key === "Escape") return run(o.onEscape);
            if (ctrl) {
                if (key === "0") return run(o.onFit);
                if (key === "+" || key === "=") return run(() => o.onZoom(1.25));
                if (key === "-") return run(() => o.onZoom(1 / 1.25));
                if (key === "a") return run(o.onAll);
                if (o.locked) return;
                if (key === "z") return run(e.shiftKey ? o.onRedo : o.onUndo);
                if (key === "y") return run(o.onRedo);
                if (key === "d") return run(o.onDuplicate);
                return;
            }
            if (e.altKey) return;
            if (e.key === " " && !(e.target as Element).closest?.("button")) return run(() => o.onGrab(true));
            if (key === "0") return run(o.onFit);
            if (key === "+") return run(() => o.onZoom(1.25));
            if (key === "-") return run(() => o.onZoom(1 / 1.25));
            if (o.locked) return;
            if (e.key === "Delete" || e.key === "Backspace") return run(o.onDelete);
            if (ARROWS[e.key] && o.selection.size) {
                const [x, y] = ARROWS[e.key];
                const step = e.shiftKey ? 20 : 2;
                return run(() => o.onNudge(x * step, y * step));
            }
            if (e.repeat) return;
            if (TOOLS[key]) return run(() => o.onTool(TOOLS[key]));
            if (NEW[key]) return run(() => o.onNew(NEW[key]));
        };
        const letGo = (e: KeyboardEvent | FocusEvent) => {
            if (!("key" in e) || e.key === " ") latest.current.onGrab(false);
        };

        const onCopy = (e: ClipboardEvent) => {
            const { data, selection, project } = latest.current;
            if (covered() || isField(e.target) || !data) return;
            const made = copies(data.map, selection, { x: 0, y: 0 });
            if (made.items.length === 0) return;
            e.preventDefault();
            const text = made.items.map((i) => ("text" in i ? i.text : "title" in i ? i.title : "")).filter(Boolean);
            e.clipboardData?.setData("text/plain", text.join("\n\n"));
            e.clipboardData?.setData(COPIED, JSON.stringify({ project, ...made }));
        };
        const onCut = (e: ClipboardEvent) => {
            onCopy(e);
            if (e.defaultPrevented && !latest.current.locked) latest.current.onDelete();
        };
        const onPaste = (e: ClipboardEvent) => {
            const o = latest.current;
            if (covered() || isField(e.target) || o.locked || !e.clipboardData || !o.data) return;
            e.preventDefault();
            const files = [...e.clipboardData.files].filter((f) => f.type.startsWith("image/"));
            const copied = e.clipboardData.getData(COPIED);
            if (copied) {
                const { project, items, arrows } = JSON.parse(copied) as Copied & { project: string };
                // Pictures and documents belong to their project.
                const known = items.filter((i) => project === o.project || (i.kind !== "image" && i.kind !== "document"));
                const box = around(known.map((i) => ({ x: i.x, y: i.y, w: i.width, h: i.height })));
                if (!box) return;
                const to = o.pointAt();
                const by = { x: Math.round(to.x - box.x - box.w / 2), y: Math.round(to.y - box.y - box.h / 2) };
                const all = new Set(known.map((i) => i.id));
                o.onPaste(copies({ characters: {}, bends: {}, items: known, arrows }, all, by));
            } else if (files.length) {
                o.onImages(files);
            } else {
                const text = e.clipboardData.getData("text/plain").trim();
                if (text) o.onPasteText(text);
            }
        };

        window.addEventListener("keydown", onKeyDown);
        window.addEventListener("keyup", letGo);
        window.addEventListener("blur", letGo);
        document.addEventListener("copy", onCopy);
        document.addEventListener("cut", onCut);
        document.addEventListener("paste", onPaste);
        return () => {
            window.removeEventListener("keydown", onKeyDown);
            window.removeEventListener("keyup", letGo);
            window.removeEventListener("blur", letGo);
            document.removeEventListener("copy", onCopy);
            document.removeEventListener("cut", onCut);
            document.removeEventListener("paste", onPaste);
        };
    }, []);
}
