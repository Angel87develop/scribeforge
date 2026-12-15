/// Makes a whole world by chance: the same number gives the same world.

import type { MapLine, Thing } from "../../lib/model";
import type { P } from "../pen";
import { CELL, TERRAINS, type Ground, type Terrain } from "../ground/raster";
import { rng, type Rng } from "../random";
import { VARIANTS } from "../sprites";
import { stampOf } from "../stamps";
import { clamp, makeField, read, type Field, type Wishes } from "./land";
import { makeRivers, makeRoads } from "./ways";

export interface MadeWorld {
    things: Thing[];
    lines: MapLine[];
}

export function generate(ground: Ground, wishes: Wishes): MadeWorld {
    const field = makeField(ground.width, ground.height, wishes);
    const r = rng(wishes.seed + 99);
    raise(ground, field);
    grow(ground, field);
    const rivers = makeRivers(field, r, Math.round(4 + wishes.rain * 12));
    const lines: MapLine[] = rivers.map(({ points, long }) => line("river", points, Math.min(17, 6 + long * 0.13)));
    const towns = wishes.towns ? settle(ground, field, rivers.map((river) => river.points), r) : [];
    if (wishes.towns) lines.push(...makeRoads(field, towns.map(({ x, y }): P => [x, y]), r).map((points) => line("road", points, 7)));
    return { things: [...plant(ground, field, lines, towns, r), ...towns], lines };
}

const line = (kind: MapLine["kind"], points: P[], width: number): MapLine => ({ id: crypto.randomUUID(), kind, points: points.map(([x, y]): P => [Math.round(x), Math.round(y)]), width: Math.round(width), color: null, name: "", straight: false });

const thing = (stamp: string, x: number, y: number, r: Rng, scale = 1): Thing => ({
    id: crypto.randomUUID(),
    stamp,
    variant: r.int(0, VARIANTS - 1),
    x: Math.round(x),
    y: Math.round(y),
    size: Math.round((stampOf(stamp)?.size ?? 80) * scale * r.in(0.86, 1.14)),
    turn: 0,
    flip: !stampOf(stamp)?.still && r.chance(0.5),
    color: null,
    opacity: 1,
});

function raise(ground: Ground, field: Field) {
    ground.keep(ground.all, "land");
    for (let y = 0; y < ground.h; y++)
        for (let x = 0; x < ground.w; x++) {
            const v = read(field, field.height, (x + 0.5) * CELL, (y + 0.5) * CELL);
            ground.land[y * ground.w + x] = Math.round(clamp(v * 42 + 0.5) * 255);
        }
    ground.landChanged(ground.all);
}

/** What grows in a place, by its warmth and its rain. */
function climateOf(heat: number, rain: number, ridge: number, high: number): Partial<Record<Terrain, number>> {
    const soft = (v: number, from: number, to: number) => clamp((v - from) / (to - from));
    const snow = soft(heat, 0.2, 0.1);
    const out: Partial<Record<Terrain, number>> = { snow };
    let left = 1 - snow;
    const rock = soft(ridge, 0.25, 0.75) * 0.85 * left;
    out.rock = rock;
    left -= rock;
    const desert = soft(heat, 0.58, 0.68) * soft(rain, 0.42, 0.32) * left;
    out.desert = desert;
    left -= desert;
    const jungle = soft(heat, 0.66, 0.76) * soft(rain, 0.56, 0.66) * left;
    out.jungle = jungle;
    left -= jungle;
    const swamp = soft(rain, 0.72, 0.8) * soft(high, 0.2, 0.1) * left;
    out.swamp = swamp;
    left -= swamp;
    const woods = soft(rain, 0.54, 0.62) * left;
    out.woods = woods;
    left -= woods;
    out.steppe = soft(rain, 0.42, 0.34) * left;
    return out;
}

function grow(ground: Ground, field: Field) {
    ground.keep(ground.all, "paint");
    const ice = TERRAINS.indexOf("ice");
    for (let y = 0; y < ground.h; y++)
        for (let x = 0; x < ground.w; x++) {
            const i = y * ground.w + x;
            const px = (x + 0.5) * CELL;
            const py = (y + 0.5) * CELL;
            const heat = read(field, field.heat, px, py);
            for (const plane of ground.paint) plane.fill(0, i * 4, i * 4 + 4);
            if (ground.coast[i] < -2) {
                if (heat < 0.12) ground.paint[ice >> 2][i * 4 + (ice & 3)] = Math.round(clamp((0.12 - heat) / 0.05) * 255);
                continue;
            }
            const mix = climateOf(heat, read(field, field.rain, px, py), read(field, field.ridge, px, py), read(field, field.height, px, py));
            for (const [name, k] of Object.entries(mix)) {
                const t = TERRAINS.indexOf(name as Terrain);
                ground.paint[t >> 2][i * 4 + (t & 3)] = Math.round(k * 255);
            }
        }
    ground.paintChanged(ground.all);
}

/** Points that keep away from each other. */
class Spots {
    private readonly cells = new Map<number, P[]>();
    constructor(private readonly gap: number) {}
    free(x: number, y: number, gap = this.gap): boolean {
        const cx = Math.floor(x / this.gap);
        const cy = Math.floor(y / this.gap);
        const reach = Math.ceil(gap / this.gap);
        for (let j = -reach; j <= reach; j++) for (let i = -reach; i <= reach; i++) for (const [a, b] of this.cells.get((cy + j) * 10007 + cx + i) ?? []) if (Math.hypot(a - x, (b - y) * 1.35) < gap) return false;
        return true;
    }
    add(x: number, y: number) {
        const key = Math.floor(y / this.gap) * 10007 + Math.floor(x / this.gap);
        this.cells.set(key, [...(this.cells.get(key) ?? []), [x, y]]);
    }
}

function settle(ground: Ground, field: Field, rivers: readonly (readonly P[])[], r: Rng): Thing[] {
    const { width, height } = ground;
    const near = (x: number, y: number) => Math.min(...rivers.flat().map(([a, b]) => Math.hypot(a - x, b - y)), 900);
    const spots: { x: number; y: number; good: number }[] = [];
    for (let i = 0; i < 1400; i++) {
        const x = r.in(0.05, 0.95) * width;
        const y = r.in(0.07, 0.95) * height;
        const coast = ground.coastAt(x, y);
        if (coast < 46 || read(field, field.ridge, x, y) > 0.12) continue;
        const heat = read(field, field.heat, x, y);
        if (heat < 0.16) continue;
        const river = near(x, y);
        if (river < 34) continue;
        spots.push({ x, y, good: (coast < 130 ? 1.3 : 0) + (river < 130 ? 1.5 : 0) + r() - Math.abs(heat - 0.5) });
    }
    spots.sort((a, b) => b.good - a.good);
    const area = (width * height) / 12e6;
    const plan: [string, number, number][] = [["capital", 1, 0], ["city", Math.round(3 * area), 560], ["town", Math.round(5 * area), 420], ["village", Math.round(9 * area), 270], ["castle", Math.round(2 * area), 360]];
    const taken: Thing[] = [];
    for (const [stamp, count, gap] of plan) {
        for (let n = 0; n < Math.max(1, count); n++) {
            const spot = spots.find((s) => taken.every((t) => Math.hypot(t.x - s.x, t.y - s.y) > gap));
            if (!spot) break;
            taken.push({ ...thing(stamp, spot.x, spot.y, r, 0.92), size: stampOf(stamp)!.size });
        }
    }
    return taken;
}

function plant(ground: Ground, field: Field, lines: readonly MapLine[], towns: readonly Thing[], r: Rng): Thing[] {
    const out: Thing[] = [];
    const ways = new Spots(40);
    for (const { points } of lines) {
        for (let i = 1; i < points.length; i++) {
            const [a, b] = [points[i - 1], points[i]];
            for (let k = 0; k <= 4; k++) ways.add(a[0] + ((b[0] - a[0]) * k) / 4, a[1] + ((b[1] - a[1]) * k) / 4);
        }
    }
    const clear = (x: number, y: number, room: number) => towns.every((t) => Math.hypot(t.x - x, (t.y - 20 - y) * 1.3) > t.size * 0.55 + room);
    const scatter = (tries: number, gap: number, pick: (x: number, y: number) => [string, number] | null, room: number) => {
        const spots = new Spots(gap);
        const n = Math.round((tries * ground.width * ground.height) / 12e6);
        for (let i = 0; i < n; i++) {
            const x = r() * ground.width;
            const y = r() * ground.height;
            if (ground.coastAt(x, y) < room * 0.6 || ground.coastAt(x, y - room * 0.6) < 0) continue;
            const what = pick(x, y);
            if (!what || !spots.free(x, y) || !ways.free(x, y - 8, room * 0.62) || !clear(x, y, room * 0.5)) continue;
            spots.add(x, y);
            out.push(thing(what[0], x, y, r, what[1]));
        }
    };
    const at = (grid: Float32Array, x: number, y: number) => read(field, grid, x, y);
    scatter(9000, 84, (x, y) => {
        const ridge = at(field.ridge, x, y);
        if (ridge < 0.42) return null;
        const cold = at(field.heat, x, y) < 0.3 || ridge > 0.93;
        const k = 0.78 + ridge * 0.5;
        return r.chance(0.16) ? [cold ? "snowy-range" : "range", k] : r.chance(0.12) ? ["sharp-peak", k * 0.9] : [cold ? "snowy-mountain" : "mountain", k];
    }, 78);
    scatter(1800, 125, (x, y) => {
        const ridge = at(field.ridge, x, y);
        if (ridge < 0.05 || ridge > 0.4) return null;
        const dry = at(field.rain, x, y) < 0.4;
        return [dry ? "bare-hills" : "hills", 0.8];
    }, 58);
    scatter(26000, 47, (x, y) => {
        if (at(field.ridge, x, y) > 0.3) return null;
        const heat = at(field.heat, x, y);
        const rain = at(field.rain, x, y);
        if (heat > 0.7 && rain > 0.6) return ["jungle", 0.78];
        if (heat < 0.15) return r.chance(0.1) && rain > 0.45 ? ["snowy-wood", 0.8] : null;
        if (rain < 0.585) return null;
        return [heat < 0.28 ? "snowy-wood" : heat < 0.42 ? "pine-wood" : heat < 0.56 ? "mixed-wood" : "oak-wood", 0.8];
    }, 44);
    scatter(900, 170, (x, y) => {
        const heat = at(field.heat, x, y);
        const rain = at(field.rain, x, y);
        if (at(field.ridge, x, y) > 0.2) return null;
        if (heat > 0.66 && rain < 0.34) return r.chance(0.55) ? ["dunes", 0.9] : r.chance(0.4) ? ["cactus", 0.8] : r.chance(0.5) ? ["mesa", 0.7] : ["palms", 0.8];
        if (rain > 0.4 && rain < 0.56 && heat > 0.2) return r.chance(0.5) ? [heat < 0.4 ? "pine" : "oak", 0.8] : r.chance(0.5) ? ["bushes", 0.7] : null;
        return null;
    }, 34);
    return out;
}

export type { Shape, Wishes } from "./land";
