/// The ground of a map: what is land and what is water, and what grows on it.
/// Kept as a grid of cells; the screen draws it at any size.

import { coastDistance } from "./distance";

/** Map units that each cell covers. */
export const CELL = 4;

/** What can be painted. The order is the one of the planes of the file: new
 *  ones go at the end and none is ever moved. */
export const TERRAINS = ["steppe", "desert", "snow", "rock", "swamp", "farm", "ash", "woods", "jungle", "shallow", "deep", "ice"] as const;
export type Terrain = (typeof TERRAINS)[number];
/** The first one that belongs in the water. */
export const FIRST_WATER = TERRAINS.indexOf("shallow");

/** Cells from the coast that still know how far it is. */
export const REACH = 60;
const TILE = 64;

export interface Rect {
    x0: number;
    y0: number;
    x1: number;
    y1: number;
}

/** What a step changed, by tile, so it can be undone. */
export type Patch = Map<number, { land?: Uint8Array; paint?: Uint8Array }>;

const grow = (a: Rect | null, b: Rect): Rect =>
    a ? { x0: Math.min(a.x0, b.x0), y0: Math.min(a.y0, b.y0), x1: Math.max(a.x1, b.x1), y1: Math.max(a.y1, b.y1) } : { ...b };

export class Ground {
    readonly w: number;
    readonly h: number;
    /** 0 is water and 255 land; the coast goes where it crosses the middle. */
    readonly land: Uint8Array;
    /** Four terrains in each. */
    readonly paint: readonly [Uint8Array, Uint8Array, Uint8Array];
    /** In cells, above zero on land. */
    readonly coast: Float32Array;

    /** What the screen has not taken yet. */
    dirtyCoast: Rect | null = null;
    dirtyPaint: Rect | null = null;

    private patch: Patch | null = null;
    private readonly across: number;

    constructor(
        readonly width: number,
        readonly height: number,
    ) {
        this.w = Math.ceil(width / CELL);
        this.h = Math.ceil(height / CELL);
        const n = this.w * this.h;
        this.land = new Uint8Array(n);
        this.paint = [new Uint8Array(n * 4), new Uint8Array(n * 4), new Uint8Array(n * 4)];
        this.coast = new Float32Array(n).fill(-REACH);
        this.across = Math.ceil(this.w / TILE);
    }

    get all(): Rect {
        return { x0: 0, y0: 0, x1: this.w, y1: this.h };
    }

    /** Call after changing `land`. */
    landChanged(rect: Rect) {
        const near = this.clip({ x0: rect.x0 - REACH, y0: rect.y0 - REACH, x1: rect.x1 + REACH, y1: rect.y1 + REACH });
        coastDistance(this.land, this.w, this.h, this.coast, near, REACH);
        this.dirtyCoast = grow(this.dirtyCoast, near);
    }
    paintChanged(rect: Rect) {
        this.dirtyPaint = grow(this.dirtyPaint, this.clip(rect));
    }

    clip(r: Rect): Rect {
        return { x0: Math.max(0, Math.floor(r.x0)), y0: Math.max(0, Math.floor(r.y0)), x1: Math.min(this.w, Math.ceil(r.x1)), y1: Math.min(this.h, Math.ceil(r.y1)) };
    }

    /** Distance to the coast in map units, above zero on land. */
    coastAt(x: number, y: number): number {
        const cx = Math.min(this.w - 1, Math.max(0, Math.floor(x / CELL)));
        const cy = Math.min(this.h - 1, Math.max(0, Math.floor(y / CELL)));
        return this.coast[cy * this.w + cx] * CELL;
    }
    isLand(x: number, y: number): boolean {
        return this.coastAt(x, y) > 0;
    }
    /** How much of a terrain there is, from 0 to 1. */
    terrainAt(index: number, x: number, y: number): number {
        const cx = Math.min(this.w - 1, Math.max(0, Math.floor(x / CELL)));
        const cy = Math.min(this.h - 1, Math.max(0, Math.floor(y / CELL)));
        return this.paint[index >> 2][(cy * this.w + cx) * 4 + (index & 3)] / 255;
    }

    // ---- Steps that can be undone -------------------------------------------

    begin() {
        this.patch = new Map();
    }
    end(): Patch | null {
        const { patch } = this;
        this.patch = null;
        return patch?.size ? patch : null;
    }

    /** Keeps how the tiles of a rectangle were. Call before changing them. */
    keep(rect: Rect, what: "land" | "paint") {
        if (!this.patch) return;
        const r = this.clip(rect);
        for (let ty = Math.floor(r.y0 / TILE); ty * TILE < r.y1; ty++)
            for (let tx = Math.floor(r.x0 / TILE); tx * TILE < r.x1; tx++) {
                const at = ty * this.across + tx;
                const had = this.patch.get(at) ?? {};
                if (had[what]) continue;
                had[what] = what === "land" ? this.copy(this.land, tx, ty, 1) : this.copyPaint(tx, ty);
                this.patch.set(at, had);
            }
    }

    /** How a tile was before the step that is going on. */
    before(tx: number, ty: number) {
        return this.patch?.get(ty * this.across + tx);
    }

    /** Puts a patch in place and leaves in it what there was, so the same one
     *  serves to go forward again. */
    swap(patch: Patch) {
        let land: Rect | null = null;
        let paint: Rect | null = null;
        for (const [at, tile] of patch) {
            const tx = at % this.across;
            const ty = Math.floor(at / this.across);
            const rect = this.tileRect(tx, ty);
            if (tile.land) {
                const now = this.copy(this.land, tx, ty, 1);
                this.put(this.land, tile.land, tx, ty, 1);
                tile.land = now;
                land = grow(land, rect);
            }
            if (tile.paint) {
                const now = this.copyPaint(tx, ty);
                const size = tile.paint.length / 3;
                this.paint.forEach((plane, i) => this.put(plane, tile.paint!.subarray(i * size, (i + 1) * size), tx, ty, 4));
                tile.paint = now;
                paint = grow(paint, rect);
            }
        }
        if (land) this.landChanged(land);
        if (paint) this.paintChanged(paint);
    }

    private tileRect(tx: number, ty: number): Rect {
        return { x0: tx * TILE, y0: ty * TILE, x1: Math.min(this.w, (tx + 1) * TILE), y1: Math.min(this.h, (ty + 1) * TILE) };
    }
    private copy(from: Uint8Array, tx: number, ty: number, depth: number): Uint8Array {
        const { x0, y0, x1, y1 } = this.tileRect(tx, ty);
        const row = (x1 - x0) * depth;
        const out = new Uint8Array(row * (y1 - y0));
        for (let y = y0; y < y1; y++) {
            const start = (y * this.w + x0) * depth;
            out.set(from.subarray(start, start + row), (y - y0) * row);
        }
        return out;
    }
    private copyPaint(tx: number, ty: number): Uint8Array {
        const parts = this.paint.map((plane) => this.copy(plane, tx, ty, 4));
        const out = new Uint8Array(parts[0].length * 3);
        parts.forEach((part, i) => out.set(part, i * part.length));
        return out;
    }
    private put(to: Uint8Array, data: Uint8Array, tx: number, ty: number, depth: number) {
        const { x0, y0, x1, y1 } = this.tileRect(tx, ty);
        const row = (x1 - x0) * depth;
        for (let y = y0; y < y1; y++) to.set(data.subarray((y - y0) * row, (y - y0 + 1) * row), (y * this.w + x0) * depth);
    }
}

export { TILE };
