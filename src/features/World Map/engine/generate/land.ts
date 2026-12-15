/// The shape and the climate of a world made by chance: plain noise, worked
/// out on a grid coarser than the one of the ground.

import { NoiseTable, rng } from "../random";

export type Shape = "continent" | "two" | "islands" | "coast" | "inland";

export interface Wishes {
    seed: number;
    shape: Shape;
    /** Part of the map that is land, from 0 to 1. */
    land: number;
    /** From 0 (flat) to 1 (full of mountains). */
    mountains: number;
    /** From 0 (frozen) to 1 (burning). */
    heat: number;
    /** From 0 (dry) to 1 (wet). */
    rain: number;
    towns: boolean;
}

/** Map units in each cell of these grids. */
export const STEP = 16;

export interface Field {
    w: number;
    h: number;
    /** Above zero on land; 1 is the highest. */
    height: Float32Array;
    /** Where the mountains stand, from 0 to 1. */
    ridge: Float32Array;
    heat: Float32Array;
    rain: Float32Array;
}

export function makeField(width: number, height: number, wishes: Wishes): Field {
    const w = Math.ceil(width / STEP) + 1;
    const h = Math.ceil(height / STEP) + 1;
    const r = rng(wishes.seed);
    const base = new NoiseTable(r.int(1, 1e6));
    const warp = new NoiseTable(r.int(1, 1e6));
    const size = Math.min(w, h);
    const raw = new Float32Array(w * h);
    const centres = wishes.shape === "two" ? [[0.27, r.in(0.36, 0.64)], [0.75, r.in(0.36, 0.64)]] : [[0.5 + r.off(0.05), 0.5 + r.off(0.05)]];
    const side = r.int(0, 3);
    for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
            // Bent before it is read, so the bays and capes are not round.
            const wx = x + (warp.at((x / size) * 130, (y / size) * 130) - 0.5) * size * 0.34;
            const wy = y + (warp.at((x / size) * 130 + 200, (y / size) * 130 + 90) - 0.5) * size * 0.34;
            const scale = wishes.shape === "islands" ? 420 : 210;
            let v = base.at((wx / size) * scale, (wy / size) * scale) * 0.72 + base.at((wx / size) * scale * 3.1 + 60, (wy / size) * scale * 3.1) * 0.28;
            const u = x / (w - 1);
            const k = y / (h - 1);
            const edge = Math.min(u, 1 - u, k * 1.05, (1 - k) * 1.05);
            if (wishes.shape === "coast") {
                const d = [u, 1 - u, k, 1 - k][side];
                v += (0.5 - d) * 1.5;
            } else if (wishes.shape === "inland") {
                v += 0.12;
            } else {
                const d = Math.min(...centres.map(([cx, cy]) => Math.hypot((u - cx) * (centres.length > 1 ? 2.35 : 1.25), (k - cy) * 1.25)));
                v += (wishes.shape === "islands" ? 0.12 : 0.62) - d * (wishes.shape === "islands" ? 0.35 : 1.35);
                v -= Math.max(0, 0.085 - edge) * 9;
            }
            raw[y * w + x] = v;
        }
    // The sea rises until the land asked for is left.
    const sorted = Float32Array.from(raw).sort();
    const sea = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * (1 - wishes.land)))];
    const top = sorted[sorted.length - 1] - sea || 1;

    const ridgeA = new NoiseTable(r.int(1, 1e6));
    const climate = new NoiseTable(r.int(1, 1e6));
    const field: Field = { w, h, height: raw.map((v) => (v - sea) / top), ridge: new Float32Array(w * h), heat: new Float32Array(w * h), rain: new Float32Array(w * h) };
    const chains = 1 - (0.06 + wishes.mountains * 0.34);
    for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
            const i = y * w + x;
            const high = field.height[i];
            // A chain runs where the noise crosses its middle.
            const n = ridgeA.at((x / size) * 105 + 40, (y / size) * 105);
            const m = ridgeA.at((x / size) * 260 + 300, (y / size) * 260 + 70);
            const chain = 1 - Math.abs(n - 0.5) * 2.3 - Math.max(0, m - 0.5) * 0.7;
            field.ridge[i] = clamp((chain - chains) / 0.14) * clamp((high - 0.05) * 9);
            const latitude = y / (h - 1);
            const warm = 0.12 + latitude * 0.86 + (wishes.heat - 0.5) * 1.15 + (climate.at((x / size) * 170, (y / size) * 170) - 0.5) * 0.26;
            field.heat[i] = clamp(warm - Math.max(0, high) * 0.16 - field.ridge[i] * 0.15);
            field.rain[i] = clamp((climate.at((x / size) * 150 + 210, (y / size) * 150 + 120) - 0.5) * 1.5 + 0.5 + (wishes.rain - 0.5) * 0.95 - high * 0.12);
        }
    return field;
}

export const clamp = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

/** A value of a grid at a point of the map. */
export function read(field: Field, grid: Float32Array, x: number, y: number): number {
    const gx = Math.min(field.w - 1.001, Math.max(0, x / STEP));
    const gy = Math.min(field.h - 1.001, Math.max(0, y / STEP));
    const x0 = Math.floor(gx);
    const y0 = Math.floor(gy);
    const fx = gx - x0;
    const fy = gy - y0;
    const i = y0 * field.w + x0;
    const top = grid[i] + (grid[i + 1] - grid[i]) * fx;
    const low = grid[i + field.w] + (grid[i + field.w + 1] - grid[i + field.w]) * fx;
    return top + (low - top) * fy;
}
