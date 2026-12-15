/// The brushes that shape the land and paint what grows on it. All of them
/// measure in map units.

import type { P } from "../pen";
import { NoiseTable } from "../random";
import { CELL, TILE, type Ground, type Rect } from "./raster";

let table: NoiseTable | null = null;
const noise = () => (table ??= new NoiseTable(20261));

const clamp = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

/** Distance from a point to a stretch of line. */
function away(px: number, py: number, [ax, ay]: P, [bx, by]: P): number {
    const dx = bx - ax;
    const dy = by - ay;
    const len = dx * dx + dy * dy;
    const k = len ? clamp(((px - ax) * dx + (py - ay) * dy) / len) : 0;
    return Math.hypot(px - ax - dx * k, py - ay - dy * k);
}

const around = (points: readonly P[], margin: number): Rect => {
    const xs = points.map((p) => p[0]);
    const ys = points.map((p) => p[1]);
    return { x0: (Math.min(...xs) - margin) / CELL, y0: (Math.min(...ys) - margin) / CELL, x1: (Math.max(...xs) + margin) / CELL + 1, y1: (Math.max(...ys) + margin) / CELL + 1 };
};

/** How far the coast goes in or out here, from -1 to 1. Fixed to the map, so
 *  two strokes that meet agree. */
function wander(x: number, y: number, size: number): number {
    const n = noise();
    const k = 90 / size;
    return (n.at(x * k, y * k) - 0.5) * 1.5 + (n.at(x * k * 3.1 + 77, y * k * 3.1) - 0.5) * 0.6;
}

/** Adds land or takes it away along a stretch. `rough` from 0 to 1. */
export function brushLand(ground: Ground, from: P, to: P, radius: number, add: boolean, rough: number) {
    const reach = radius * (1 + rough * 0.75) + CELL;
    const rect = ground.clip(around([from, to], reach));
    if (rect.x1 <= rect.x0 || rect.y1 <= rect.y0) return;
    ground.keep(rect, "land");
    const { land, w } = ground;
    const size = Math.max(60, radius * 1.1);
    for (let y = rect.y0; y < rect.y1; y++) {
        const py = (y + 0.5) * CELL;
        for (let x = rect.x0; x < rect.x1; x++) {
            const px = (x + 0.5) * CELL;
            const d = away(px, py, from, to);
            if (d > reach) continue;
            const edge = radius * (1 + (rough ? wander(px, py, size) * rough : 0));
            cover(land, y * w + x, clamp((edge - d) / CELL + 0.5), add);
        }
    }
    ground.landChanged(rect);
}

function cover(land: Uint8Array, i: number, amount: number, add: boolean) {
    const v = Math.round(amount * 255);
    if (add) {
        if (v > land[i]) land[i] = v;
    } else if (255 - v < land[i]) land[i] = 255 - v;
}

/** Fills a closed outline with land or with water. */
export function fillLand(ground: Ground, outline: readonly P[], add: boolean, rough: number) {
    if (outline.length < 3) return;
    const size = 220;
    const push = rough * 46;
    const rect = ground.clip(around(outline, push + CELL));
    if (rect.x1 <= rect.x0 || rect.y1 <= rect.y0) return;
    ground.keep(rect, "land");
    const { land, w } = ground;
    for (let y = rect.y0; y < rect.y1; y++) {
        const py = (y + 0.5) * CELL;
        for (let x = rect.x0; x < rect.x1; x++) {
            const px = (x + 0.5) * CELL;
            let inside = false;
            let d = Infinity;
            for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
                const [ax, ay] = outline[i];
                const [bx, by] = outline[j];
                if (ay > py !== by > py && px < ((bx - ax) * (py - ay)) / (by - ay) + ax) inside = !inside;
                d = Math.min(d, away(px, py, outline[i], outline[j]));
            }
            const signed = (inside ? d : -d) + (rough ? wander(px, py, size) * push : 0);
            cover(land, y * w + x, clamp(signed / CELL + 0.5), add);
        }
    }
    ground.landChanged(rect);
}

/** Makes the coast rounder under the brush. */
export function softenLand(ground: Ground, from: P, to: P, radius: number) {
    const rect = ground.clip(around([from, to], radius + CELL));
    if (rect.x1 <= rect.x0 || rect.y1 <= rect.y0) return;
    ground.keep(rect, "land");
    const { land, w } = ground;
    const cw = rect.x1 - rect.x0;
    const ch = rect.y1 - rect.y0;
    const out = new Float32Array(cw * ch);
    let mid = out;
    const r = 3;
    for (let pass = 0; pass < 2; pass++) {
        for (let y = 0; y < ch; y++)
            for (let x = 0; x < cw; x++) {
                let sum = 0;
                for (let k = -r; k <= r; k++) {
                    const gx = pass ? x + rect.x0 : Math.min(w - 1, Math.max(0, x + rect.x0 + k));
                    const gy = pass ? Math.min(ch - 1, Math.max(0, y + k)) : y + rect.y0;
                    sum += pass ? mid[gy * cw + x] : land[gy * w + gx];
                }
                out[y * cw + x] = sum / (r * 2 + 1);
            }
        if (!pass) mid = out.slice();
    }
    for (let y = 0; y < ch; y++)
        for (let x = 0; x < cw; x++) {
            const d = away((x + rect.x0 + 0.5) * CELL, (y + rect.y0 + 0.5) * CELL, from, to);
            const k = clamp((1 - d / radius) * 3);
            if (!k) continue;
            const i = (y + rect.y0) * w + x + rect.x0;
            // Pulled back to a clean edge, or the coast would melt away.
            const v = clamp((out[y * cw + x] / 255 - 0.5) * 2.2 + 0.5) * 255;
            land[i] = Math.round(land[i] + (v - land[i]) * k);
        }
    ground.landChanged(rect);
}

/** Fills the land or the water that is joined to a point. */
export function bucketLand(ground: Ground, [x, y]: P, add: boolean) {
    const { land, w, h } = ground;
    const start = Math.floor(y / CELL) * w + Math.floor(x / CELL);
    if (x < 0 || y < 0 || x >= ground.width || y >= ground.height || land[start] > 127 === add) return;
    ground.keep(ground.all, "land");
    const seen = flood(land, w, h, start);
    const v = add ? 255 : 0;
    for (let i = 0; i < land.length; i++) if (seen[i]) land[i] = v;
    ground.landChanged(ground.all);
}

/** The cells joined to one that are on its same side of the coast, with the
 *  ones that the coast crosses. */
function flood(land: Uint8Array, w: number, h: number, start: number): Uint8Array {
    const seen = new Uint8Array(land.length);
    const side = land[start] > 127;
    const queue = [start];
    seen[start] = 1;
    while (queue.length) {
        const i = queue.pop()!;
        if (land[i] > 127 !== side) continue;
        const x = i % w;
        if (x > 0 && !seen[i - 1]) (seen[i - 1] = 1), queue.push(i - 1);
        if (x < w - 1 && !seen[i + 1]) (seen[i + 1] = 1), queue.push(i + 1);
        if (i >= w && !seen[i - w]) (seen[i - w] = 1), queue.push(i - w);
        if (i < w * (h - 1) && !seen[i + w]) (seen[i + w] = 1), queue.push(i + w);
    }
    return seen;
}

/** How much of each cell a stroke has covered until now: going twice over the
 *  same place in one stroke does not paint it twice. */
export class Stroke {
    private readonly covered: Uint8Array;

    constructor(private readonly ground: Ground) {
        this.covered = new Uint8Array(ground.w * ground.h);
    }

    /** Paints a terrain; `index` -1 leaves the ground bare. */
    paint(from: P, to: P, radius: number, index: number, strength: number, soft: number) {
        const { ground, covered } = this;
        const reach = radius * 1.3 + CELL;
        const rect = ground.clip(around([from, to], reach));
        if (rect.x1 <= rect.x0 || rect.y1 <= rect.y0) return;
        ground.keep(rect, "paint");
        const core = radius * (1 - soft);
        const size = Math.max(50, radius * 0.8);
        for (let y = rect.y0; y < rect.y1; y++) {
            const py = (y + 0.5) * CELL;
            for (let x = rect.x0; x < rect.x1; x++) {
                const px = (x + 0.5) * CELL;
                const d = away(px, py, from, to) * (1 + wander(px, py, size) * 0.22);
                if (d >= radius) continue;
                const k = d <= core ? 1 : 1 - (d - core) / Math.max(CELL, radius - core);
                const v = Math.round(k * k * (3 - 2 * k) * strength * 255);
                const i = y * ground.w + x;
                if (v <= covered[i]) continue;
                covered[i] = v;
                mixCell(ground, x, y, index, v / 255);
            }
        }
        ground.paintChanged(rect);
    }
}

/** Sets a cell to how it was before the stroke with the terrain over it. */
function mixCell(ground: Ground, x: number, y: number, index: number, k: number) {
    const tx = Math.floor(x / TILE);
    const ty = Math.floor(y / TILE);
    const old = ground.before(tx, ty)?.paint;
    const i = (y * ground.w + x) * 4;
    const tw = Math.min(ground.w, (tx + 1) * TILE) - tx * TILE;
    const o = ((y - ty * TILE) * tw + (x - tx * TILE)) * 4;
    const plane = old ? old.length / 3 : 0;
    for (let p = 0; p < 3; p++) {
        const to = ground.paint[p];
        for (let c = 0; c < 4; c++) {
            const was = old ? old[p * plane + o + c] : to[i + c];
            to[i + c] = Math.round(was * (1 - k) + (p * 4 + c === index ? 255 * k : 0));
        }
    }
}

/** Covers all the land, or all the water, with a terrain. */
export function paintAll(ground: Ground, index: number, land: boolean) {
    ground.keep(ground.all, "paint");
    for (let i = 0; i < ground.land.length; i++) {
        if (ground.coast[i] > 0 !== land) continue;
        for (let p = 0; p < 12; p++) ground.paint[p >> 2][i * 4 + (p & 3)] = p === index ? 255 : 0;
    }
    ground.paintChanged(ground.all);
}
