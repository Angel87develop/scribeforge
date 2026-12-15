/// The canvases of an open map and the pointer over them.

import { useEffect, useLayoutEffect, useRef } from "react";
import { GroundRenderer } from "../engine/ground/renderer";
import type { MapEditor } from "../editor/MapEditor";
import type { Settings } from "../editor/settings";
import type { Touch } from "../editor/tool";

interface Props {
    editor: MapEditor;
    onError: (message: string) => void;
    /** Pictures dropped on the map. */
    onFiles: (files: File[], at: { x: number; y: number }) => void;
}

/** The tools whose width changes with Alt and the wheel. */
const WIDTHS: Partial<Record<string, [keyof Settings, string, number, number]>> = {
    land: ["land", "size", 20, 1600],
    terrain: ["terrain", "size", 20, 1600],
    eraser: ["eraser", "size", 20, 1200],
    stamps: ["stamps", "spread", 60, 1600],
};

export function resizeBrush(editor: MapEditor, factor: number) {
    if (editor.toolId === "stamps" && editor.settings.stamps.way === "one") {
        return editor.set("stamps", { scale: Math.min(4, Math.max(0.2, Math.round(editor.settings.stamps.scale * factor * 100) / 100)) });
    }
    const [tool, field, least, most] = WIDTHS[editor.toolId] ?? [];
    if (!tool || !field) return;
    const now = (editor.settings[tool] as unknown as Record<string, number>)[field];
    editor.set(tool, { [field]: Math.round(Math.min(most!, Math.max(least!, now * factor))) } as never);
}

export function Stage({ editor, onError, onFiles }: Props) {
    const box = useRef<HTMLDivElement>(null);
    const scene = useRef<HTMLCanvasElement>(null);
    const over = useRef<HTMLCanvasElement>(null);

    useLayoutEffect(() => {
        // A canvas of its own: one that lost its context is no longer any use.
        const canvas = document.createElement("canvas");
        box.current!.prepend(canvas);
        const screens = { ground: canvas, scene: scene.current!, over: over.current! };
        let renderer: GroundRenderer | null = null;
        const start = () => {
            try {
                renderer = new GroundRenderer(canvas);
            } catch (e) {
                onError(String(e));
            }
            editor.mount(screens, renderer);
        };
        start();
        // The graphics card can drop everything, as when the computer sleeps.
        const lost = (e: Event) => (e.preventDefault(), editor.mount(screens, null));
        canvas.addEventListener("webglcontextlost", lost);
        canvas.addEventListener("webglcontextrestored", start);
        const el = box.current!;
        const measure = () => editor.resize(el.clientWidth, el.clientHeight);
        const watch = new ResizeObserver(measure);
        watch.observe(el);
        measure();
        el.focus();
        return () => {
            watch.disconnect();
            canvas.removeEventListener("webglcontextlost", lost);
            canvas.removeEventListener("webglcontextrestored", start);
            editor.unmount();
            renderer?.dispose();
            canvas.remove();
        };
    }, [editor]); // eslint-disable-line react-hooks/exhaustive-deps

    useEffect(() => {
        const el = box.current!;
        let grabbing = false;
        let down: "tool" | "pan" | null = null;
        let from = { x: 0, y: 0 };
        let panned = false;
        let last: Touch | null = null;

        const touch = (e: MouseEvent): Touch => {
            const r = el.getBoundingClientRect();
            const sx = e.clientX - r.left;
            const sy = e.clientY - r.top;
            const { x, y, scale } = editor.view;
            return { x: x + sx / scale, y: y + sy / scale, sx, sy, shift: e.shiftKey, alt: e.altKey, ctrl: e.ctrlKey || e.metaKey };
        };
        const cursor = (name?: string | void) => {
            el.style.cursor = grabbing ? "grab" : name || editor.tool.cursor;
        };
        const hover = (at: Touch | null) => {
            last = at;
            cursor(editor.tool.hover?.(at));
        };

        const onDown = (e: PointerEvent) => {
            if (e.button > 2) return;
            el.focus();
            el.setPointerCapture(e.pointerId);
            from = { x: e.clientX, y: e.clientY };
            panned = false;
            down = e.button !== 0 || grabbing || editor.toolId === "hand" ? "pan" : "tool";
            if (down === "tool") editor.tool.down(touch(e));
            e.preventDefault();
        };
        const onMove = (e: PointerEvent) => {
            const at = touch(e);
            if (!down) return hover(at);
            if (down === "tool") return editor.tool.move(at);
            if (!panned && Math.hypot(e.clientX - from.x, e.clientY - from.y) < 4) return;
            panned = true;
            el.style.cursor = "grabbing";
            editor.panBy(e.clientX - from.x, e.clientY - from.y);
            from = { x: e.clientX, y: e.clientY };
        };
        const onUp = (e: PointerEvent) => {
            const was = down;
            down = null;
            if (was === "tool") editor.tool.up(touch(e));
            else if (was === "pan" && !panned && e.button === 0 && editor.toolId === "hand" && !grabbing) editor.tool.up(touch(e));
            if (was) hover(touch(e));
        };
        const onLeave = () => !down && hover(null);
        const onDouble = (e: MouseEvent) => !grabbing && editor.tool.double?.(touch(e));
        const onWheel = (e: WheelEvent) => {
            e.preventDefault();
            const step = Math.max(-240, Math.min(240, e.deltaY * (e.deltaMode ? 30 : 1) || e.deltaX));
            if (e.altKey) return resizeBrush(editor, Math.exp(-step * 0.0012));
            const at = touch(e);
            editor.zoomAt(at.sx, at.sy, Math.exp(-step * (e.ctrlKey ? 0.006 : 0.0016)));
            if (!down) hover(touch(e));
        };
        const onKey = (e: KeyboardEvent) => {
            const writing = (e.target as Element | null)?.closest?.("input, textarea, select, [contenteditable]");
            if (e.code === "Space" && !writing) {
                e.preventDefault();
                if (grabbing !== (e.type === "keydown")) (grabbing = e.type === "keydown"), cursor();
            }
            // The ring says at once what Alt does.
            if (e.key === "Alt" && last && !down) e.preventDefault(), hover({ ...last, alt: e.type === "keydown" });
        };
        const onBlur = () => (grabbing = false);
        const noMenu = (e: Event) => e.preventDefault();

        el.addEventListener("pointerdown", onDown);
        el.addEventListener("pointermove", onMove);
        el.addEventListener("pointerup", onUp);
        el.addEventListener("pointercancel", onUp);
        el.addEventListener("pointerleave", onLeave);
        el.addEventListener("dblclick", onDouble);
        el.addEventListener("wheel", onWheel, { passive: false });
        el.addEventListener("contextmenu", noMenu);
        window.addEventListener("keydown", onKey);
        window.addEventListener("keyup", onKey);
        window.addEventListener("blur", onBlur);
        const stop = editor.subscribe(() => !down && cursor(last ? editor.tool.hover?.(last) : undefined));
        cursor();
        return () => {
            el.removeEventListener("pointerdown", onDown);
            el.removeEventListener("pointermove", onMove);
            el.removeEventListener("pointerup", onUp);
            el.removeEventListener("pointercancel", onUp);
            el.removeEventListener("pointerleave", onLeave);
            el.removeEventListener("dblclick", onDouble);
            el.removeEventListener("wheel", onWheel);
            el.removeEventListener("contextmenu", noMenu);
            window.removeEventListener("keydown", onKey);
            window.removeEventListener("keyup", onKey);
            window.removeEventListener("blur", onBlur);
            stop();
        };
    }, [editor]);

    return (
        <div
            ref={box}
            className="wm-stage"
            tabIndex={-1}
            onDragOver={(e) => e.dataTransfer.types.includes("Files") && e.preventDefault()}
            onDrop={(e) => {
                e.preventDefault();
                const r = e.currentTarget.getBoundingClientRect();
                const { x, y, scale } = editor.view;
                onFiles([...e.dataTransfer.files], { x: x + (e.clientX - r.left) / scale, y: y + (e.clientY - r.top) / scale });
            }}
        >
            <canvas ref={scene} />
            <canvas ref={over} />
        </div>
    );
}
