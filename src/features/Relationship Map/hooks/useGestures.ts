/// Everything done with the pointer on the canvas: moving around, selecting,
/// dragging cards and items, changing their size, joining two of them,
/// bending a line, drawing and erasing.
///
/// What is under the pointer is known by its attributes: `data-node` (a card
/// or an item), `data-link` (a line or its label), `data-join` (the dots at
/// the edges of a node) and `data-size` (the corners of an item).

import { useCallback, useEffect, useRef, useState, type PointerEvent as Press, type RefObject } from "react";
import type { MapItem } from "../../../shared/ipc";
import { bendTo, boxBetween, grow, holds, overlap, type Box, type Point } from "../lib/geometry";
import { follow } from "../lib/follow";
import { distanceToStroke, keepsRatio, LEAST } from "../lib/items";
import { signed, type Live, type Scene } from "./useScene";
import type { MapView } from "./useView";

export type Tool = "hand" | "select" | "draw" | "erase";

interface Options {
    canvas: RefObject<HTMLDivElement | null>;
    view: MapView;
    tool: Tool;
    scene: Scene;
    /** Show what the gesture is changing. */
    setLive: (live: Live) => void;
    selection: ReadonlySet<string>;
    /** Nothing can be changed, only looked at. */
    locked: boolean;
    onSelect: (ids: ReadonlySet<string>) => void;
    onMove: (ids: ReadonlySet<string>, dx: number, dy: number) => void;
    onResize: (id: string, box: Box) => void;
    onBend: (id: string, bend: number) => void;
    onJoin: (from: string, to: string | null) => void;
    onDraw: (points: number[]) => void;
    onErase: (ids: ReadonlySet<string>) => void;
}

/** Near the edges of the canvas, dragging moves the map. */
const EDGE = 36;
const EDGE_SPEED = 12;
/** The eraser touches what is this near, on screen. */
const ERASER = 9;

const NOTHING: Live = {};

export function useGestures(options: Options) {
    const [panning, setPanning] = useState(false);
    const latest = useRef(options);
    latest.current = options;
    const { canvas, view, setLive } = options;

    const startPan = useCallback(
        (e: Press, click: () => void) => {
            const from = view.now.current;
            setPanning(true);
            follow(e, {
                move: (m) => view.set({ ...from, x: from.x + m.clientX - e.clientX, y: from.y + m.clientY - e.clientY }),
                end: (done, moved) => {
                    setPanning(false);
                    if (done && !moved) click();
                },
            });
        },
        [view],
    );

    /** A drag in the pixels of the map that goes on when it reaches an edge. */
    const startDrag = useCallback(
        (e: Press, move: (at: Point, from: Point, e: PointerEvent) => void, end: (done: boolean, moved: boolean) => void) => {
            const from = view.toMap(e.clientX, e.clientY);
            follow(e, {
                move: (m) => move(view.toMap(m.clientX, m.clientY), from, m),
                end: (done, moved) => {
                    setLive(NOTHING);
                    end(done, moved);
                },
                frame: (m) => {
                    const r = canvas.current?.getBoundingClientRect();
                    if (!r) return;
                    const push = (v: number, lo: number, hi: number) =>
                        v < lo + EDGE ? Math.min(1, (lo + EDGE - v) / EDGE) : v > hi - EDGE ? -Math.min(1, (v - hi + EDGE) / EDGE) : 0;
                    const x = push(m.clientX, r.left, r.right) * EDGE_SPEED;
                    const y = push(m.clientY, r.top, r.bottom) * EDGE_SPEED;
                    if (!x && !y) return;
                    const v = view.now.current;
                    view.set({ ...v, x: v.x + x, y: v.y + y });
                    move(view.toMap(m.clientX, m.clientY), from, m);
                },
            });
        },
        [canvas, view, setLive],
    );

    const onPointerDown = useCallback(
        (e: Press<HTMLDivElement>) => {
            const { scene, selection, locked, tool, onSelect } = latest.current;
            const target = e.target as Element;
            if (e.button > 1 || target.closest("input, textarea, select, button")) return;
            // Whatever was on its way somewhere stops under the pointer.
            view.set(view.now.current);
            const node = target.closest<HTMLElement>("[data-node]")?.dataset.node;
            const link = target.closest<HTMLElement | SVGElement>("[data-link]")?.dataset.link;
            const join = target.closest("[data-join]");
            const corner = target.closest<HTMLElement>("[data-size]")?.dataset.size;
            const add = e.shiftKey || e.ctrlKey || e.metaKey;
            const pick = (id: string) => {
                if (!add) return onSelect(new Set([id]));
                const next = new Set(selection);
                if (!next.delete(id)) next.add(id);
                onSelect(next);
            };
            const clear = () => onSelect(new Set());

            if (e.button === 1) {
                e.preventDefault();
                return startPan(e, () => undefined);
            }
            if (!locked && tool === "draw") return draw(e);
            if (!locked && tool === "erase") return erase(e);
            if (locked) return startPan(e, () => (node ? pick(node) : link ? pick(link) : clear()));

            if (join && node) return startJoin(e, node);
            if (corner && node) return startResize(e, node, corner);
            if (link) return startBend(e, link, () => pick(link));
            if (node) {
                const ids = selection.has(node) ? new Set([...selection].filter((id) => scene.boxes.has(id))) : new Set([node]);
                let by = { x: 0, y: 0 };
                return startDrag(
                    e,
                    (at, from) => {
                        by = { x: Math.round(at.x - from.x), y: Math.round(at.y - from.y) };
                        setLive({ moving: { ids, dx: by.x, dy: by.y } });
                    },
                    (done, moved) => {
                        if (!done) return;
                        if (!moved) return pick(node);
                        if (!selection.has(node)) onSelect(ids);
                        if (by.x || by.y) latest.current.onMove(ids, by.x, by.y);
                    },
                );
            }
            if (tool === "hand" && !e.shiftKey) return startPan(e, clear);

            // A box around what to select.
            let chosen = selection;
            startDrag(
                e,
                (at, from) => {
                    const marquee = boxBetween(from, at);
                    chosen = new Set(add ? selection : []);
                    for (const [id, b] of scene.boxes) if (overlap(marquee, b) > 0) (chosen as Set<string>).add(id);
                    setLive({ marquee });
                },
                (done, moved) => done && (moved ? onSelect(chosen) : clear()),
            );
        },
        // The gestures below read the options of the moment.
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [view, startPan, startDrag],
    );

    function startJoin(e: Press, from: string) {
        const { scene, onJoin } = latest.current;
        let target: string | null = null;
        const nodes = [...scene.cast.map((c) => c.id), ...scene.items.map((i) => i.id).reverse()];
        startDrag(
            e,
            (at) => {
                target = nodes.find((id) => id !== from && holds(grow(scene.boxes.get(id)!, 8), at)) ?? null;
                setLive({ joining: { from, at, target } });
            },
            (done, moved) => done && moved && onJoin(from, target),
        );
    }

    function startBend(e: Press, id: string, click: () => void) {
        const { scene, onBend } = latest.current;
        const link = scene.links.find((l) => l.id === id);
        const a = link && scene.boxes.get(link.from);
        const b = link && scene.boxes.get(link.to);
        let bend = 0;
        startDrag(
            e,
            (at) => {
                if (!a || !b) return;
                bend = Math.round(signed(link.from, link.to, bendTo(a, b, at)));
                // Near the straight line it becomes straight.
                if (Math.abs(bend) < 6) bend = 0;
                setLive({ bending: { id, bend } });
            },
            (done, moved) => {
                if (!done) return;
                if (moved) onBend(id, bend);
                else click();
            },
        );
    }

    function startResize(e: Press, id: string, corner: string) {
        const { scene, onResize } = latest.current;
        const item = scene.items.find((i) => i.id === id);
        const start = scene.boxes.get(id);
        if (!item || !start) return;
        let box = start;
        startDrag(
            e,
            (at, from) => {
                box = resized(item, start, corner, at.x - from.x, at.y - from.y);
                setLive({ sizing: { id, box } });
            },
            (done, moved) => done && moved && onResize(id, box),
        );
    }

    function draw(e: Press) {
        const from = view.toMap(e.clientX, e.clientY);
        const points = [from.x, from.y];
        setLive({ stroke: [...points] });
        follow(e, {
            move: (m) => {
                // Every position the pen went through, not only one a frame.
                for (const p of m.getCoalescedEvents?.() ?? [m]) {
                    const { x, y } = view.toMap(p.clientX, p.clientY);
                    const n = points.length;
                    if (Math.hypot(x - points[n - 2], y - points[n - 1]) * view.now.current.zoom >= 2) points.push(x, y);
                }
                setLive({ stroke: [...points] });
            },
            end: (done) => {
                setLive(NOTHING);
                if (done) latest.current.onDraw(points);
            },
        });
    }

    function erase(e: Press) {
        const { scene, onErase } = latest.current;
        const erased = new Set<string>();
        const touch = (clientX: number, clientY: number) => {
            const { x, y } = view.toMap(clientX, clientY);
            for (const i of scene.items) {
                if (i.kind !== "drawing" || erased.has(i.id)) continue;
                if (distanceToStroke(i, x, y) <= ERASER / view.now.current.zoom + i.size / 2) erased.add(i.id);
            }
            setLive({ erased: new Set(erased) });
        };
        touch(e.clientX, e.clientY);
        follow(e, {
            move: (m) => (m.getCoalescedEvents?.() ?? [m]).forEach((p) => touch(p.clientX, p.clientY)),
            end: (done) => {
                setLive(NOTHING);
                if (done && erased.size) onErase(erased);
            },
        });
    }

    // The wheel zooms where the pointer is. Touchpads, which also move
    // sideways, move the map; pinching on them zooms.
    useEffect(() => {
        const el = canvas.current;
        if (!el) return;
        const onWheel = (e: WheelEvent) => {
            const inside = (e.target as Element).closest<HTMLElement>(".rm-item.selected .rm-scroll");
            if (inside && inside.scrollHeight > inside.clientHeight && !e.ctrlKey) return;
            e.preventDefault();
            if (e.deltaX && !e.ctrlKey) {
                const v = view.now.current;
                return view.set({ ...v, x: v.x - e.deltaX, y: v.y - e.deltaY });
            }
            const r = el.getBoundingClientRect();
            const lines = e.deltaMode === WheelEvent.DOM_DELTA_LINE ? 16 : 1;
            const by = Math.max(-240, Math.min(240, e.deltaY * lines));
            view.zoomAt({ x: e.clientX - r.left, y: e.clientY - r.top }, Math.exp(-by * (e.ctrlKey ? 0.008 : 0.0016)));
        };
        el.addEventListener("wheel", onWheel, { passive: false });
        return () => el.removeEventListener("wheel", onWheel);
    }, [canvas, view]);

    return { panning, onPointerDown };
}

/** The box of an item after dragging one of its corners. */
function resized(item: MapItem, b: Box, corner: string, dx: number, dy: number): Box {
    const least = LEAST[item.kind];
    const left = corner.includes("w");
    const top = corner.includes("n");
    const sideways = corner === "w" || corner === "e";
    let w = Math.max(least.w, b.w + (left ? -dx : dx));
    let h = sideways ? b.h : Math.max(least.h, b.h + (top ? -dy : dy));
    if (keepsRatio(item)) {
        const k = Math.max(w / b.w, h / b.h, least.w / b.w, least.h / b.h);
        w = b.w * k;
        h = b.h * k;
    }
    w = Math.round(w);
    h = Math.round(h);
    return { x: left ? b.x + b.w - w : b.x, y: top ? b.y + b.h - h : b.y, w, h };
}
