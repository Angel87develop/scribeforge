/// What part of the map is on screen and how big: moving, zooming, fitting
/// everything and going to one thing.

import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from "react";
import type { Box, Point } from "../lib/geometry";

export interface View {
    /** Where the origin of the map is on screen. */
    x: number;
    y: number;
    zoom: number;
}

/** Parts of the canvas that panels cover. */
export interface Insets {
    left: number;
    right: number;
    top: number;
    bottom: number;
}

export const MIN_ZOOM = 0.12;
export const MAX_ZOOM = 3;
const FLY_MS = 360;

const clampZoom = (z: number) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, z));

function stored(key: string): View | null {
    try {
        const v = JSON.parse(localStorage.getItem(key) ?? "") as View;
        return [v.x, v.y, v.zoom].every(Number.isFinite) ? { ...v, zoom: clampZoom(v.zoom) } : null;
    } catch {
        return null;
    }
}

export function useView(canvas: RefObject<HTMLDivElement | null>, key: string) {
    const [view, setView] = useState<View>(() => stored(key) ?? { x: 0, y: 0, zoom: 1 });
    /** Whether this map was looked at before on this computer. */
    const remembered = useMemo(() => stored(key) !== null, [key]);
    const now = useRef(view);
    const flight = useRef(0);

    const show = useCallback((v: View) => {
        now.current = v;
        setView(v);
    }, []);

    useEffect(() => {
        const timer = window.setTimeout(() => localStorage.setItem(key, JSON.stringify(view)), 300);
        return () => window.clearTimeout(timer);
    }, [view, key]);
    useEffect(() => () => cancelAnimationFrame(flight.current), []);

    const set = useCallback(
        (v: View) => {
            cancelAnimationFrame(flight.current);
            show(v);
        },
        [show],
    );

    const fly = useCallback(
        (to: View) => {
            cancelAnimationFrame(flight.current);
            if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return show(to);
            const from = now.current;
            const start = performance.now();
            const frame = (time: number) => {
                const k = Math.min(1, Math.max(0, (time - start) / FLY_MS));
                const e = 1 - (1 - k) ** 3;
                const between = (a: number, b: number) => a + (b - a) * e;
                show(k === 1 ? to : { x: between(from.x, to.x), y: between(from.y, to.y), zoom: between(from.zoom, to.zoom) });
                if (k < 1) flight.current = requestAnimationFrame(frame);
            };
            flight.current = requestAnimationFrame(frame);
        },
        [show],
    );

    /** A point of the window, on the map. */
    const toMap = useCallback(
        (clientX: number, clientY: number): Point => {
            const r = canvas.current?.getBoundingClientRect();
            const { x, y, zoom } = now.current;
            return { x: (clientX - (r?.left ?? 0) - x) / zoom, y: (clientY - (r?.top ?? 0) - y) / zoom };
        },
        [canvas],
    );

    /** The middle of the free part of the canvas, in its own pixels. */
    const center = useCallback(
        (insets: Insets): Point => {
            const w = canvas.current?.clientWidth ?? 0;
            const h = canvas.current?.clientHeight ?? 0;
            return { x: (insets.left + w - insets.right) / 2, y: (insets.top + h - insets.bottom) / 2 };
        },
        [canvas],
    );

    /** Zoom keeping a point of the canvas where it is. */
    const zoomAt = useCallback(
        (at: Point, factor: number, smooth = false) => {
            const v = now.current;
            const zoom = clampZoom(v.zoom * factor);
            const k = zoom / v.zoom;
            (smooth ? fly : set)({ x: at.x - (at.x - v.x) * k, y: at.y - (at.y - v.y) * k, zoom });
        },
        [fly, set],
    );

    /** Show a whole part of the map, never bigger than `most`. */
    const fit = useCallback(
        (box: Box | null, insets: Insets, { most = 1.1, smooth = true } = {}) => {
            const el = canvas.current;
            if (!el || !box) return;
            const w = Math.max(80, el.clientWidth - insets.left - insets.right);
            const h = Math.max(80, el.clientHeight - insets.top - insets.bottom);
            const zoom = clampZoom(Math.min(most, w / Math.max(1, box.w), h / Math.max(1, box.h)));
            const c = center(insets);
            (smooth ? fly : set)({ x: c.x - (box.x + box.w / 2) * zoom, y: c.y - (box.y + box.h / 2) * zoom, zoom });
        },
        [canvas, center, fly, set],
    );

    /** Bring a point of the map to the middle. */
    const goTo = useCallback(
        (p: Point, insets: Insets, least = 0.85) => {
            const zoom = Math.max(now.current.zoom, least);
            const c = center(insets);
            fly({ x: c.x - p.x * zoom, y: c.y - p.y * zoom, zoom });
        },
        [center, fly],
    );

    /** Move as little as needed to see a box. */
    const reveal = useCallback(
        (box: Box, insets: Insets) => {
            const el = canvas.current;
            if (!el) return;
            const { x, y, zoom } = now.current;
            const push = (start: number, size: number, lo: number, hi: number) =>
                start < lo ? lo - start : start + size > hi ? Math.max(hi - start - size, lo - start) : 0;
            const dx = push(box.x * zoom + x, box.w * zoom, insets.left, el.clientWidth - insets.right);
            const dy = push(box.y * zoom + y, box.h * zoom, insets.top, el.clientHeight - insets.bottom);
            if (dx || dy) fly({ x: x + dx, y: y + dy, zoom });
        },
        [canvas, fly],
    );

    /** These never change, unlike `view`. */
    const control = useMemo(
        () => ({ now, set, toMap, center, zoomAt, fit, goTo, reveal }),
        [set, toMap, center, zoomAt, fit, goTo, reveal],
    );
    return { view, remembered, control };
}

export type MapView = ReturnType<typeof useView>["control"];
