/// Finds the way between two points of the map as a traveller would: by the
/// roads when there are, around the mountains and the sea. Boats, only by
/// water. It is a search over a grid, and always gives the same answer.

import type { MapLine, Thing, WorldMap } from "../lib/model";
import { spread, type Grid } from "./generate/ways";
import { TERRAINS, type Ground } from "./ground/raster";
import { simpler } from "./simpler";
import type { P } from "./pen";
import { wayOf } from "./scene/lines";
import { stampOf } from "./stamps";

const STEP = 16;
/** What a cell costs where one cannot go: only worth it for a strait. */
const BARRED = 45;

const SLOW: Partial<Record<(typeof TERRAINS)[number], number>> = { swamp: 2.2, rock: 1.6, snow: 0.9, desert: 0.5, jungle: 1.1, woods: 0.4, ash: 0.5 };
const CLIMB = new Set(["mountain", "range", "sharp-peak", "snowy-mountain", "snowy-range", "volcano", "cliff"]);

interface Costs extends Grid {
    cost: Float32Array;
}

/** Kept while the ground and the drawings are the same. */
let last: { ground: Ground; turn: number; things: readonly Thing[]; lines: readonly MapLine[]; alone: boolean; land: Costs; sea: Costs } | null = null;

function costsOf(ground: Ground, turn: number, map: WorldMap): { land: Costs; sea: Costs } {
    const alone = !!map.backdrop?.alone;
    if (last && last.ground === ground && last.turn === turn && last.things === map.things && last.lines === map.lines && last.alone === alone) return last;
    const w = Math.ceil(map.width / STEP) + 1;
    const h = Math.ceil(map.height / STEP) + 1;
    const land = new Float32Array(w * h).fill(1);
    const sea = new Float32Array(w * h).fill(1);
    // Of a map drawn somewhere else only the roads are known.
    if (!alone) {
        for (let y = 0; y < h; y++)
            for (let x = 0; x < w; x++) {
                const [px, py] = [x * STEP, y * STEP];
                const coast = ground.coastAt(px, py);
                const i = y * w + x;
                land[i] = coast > 0 ? 1 : BARRED;
                sea[i] = coast < 0 ? (coast > -28 ? 1.9 : 1) : BARRED;
                if (coast > 0) TERRAINS.forEach((name, t) => SLOW[name] && (land[i] += SLOW[name] * ground.terrainAt(t, px, py)));
                else sea[i] += 5 * ground.terrainAt(TERRAINS.indexOf("ice"), px, py);
            }
        for (const thing of map.things) {
            if (!CLIMB.has(thing.stamp) && stampOf(thing.stamp)?.group !== "relief") continue;
            const steep = CLIMB.has(thing.stamp) ? 7 : 1.2;
            const r = thing.size * 0.42;
            const [x0, x1] = [Math.max(0, Math.floor((thing.x - r) / STEP)), Math.min(w - 1, Math.ceil((thing.x + r) / STEP))];
            const [y0, y1] = [Math.max(0, Math.floor((thing.y - r * 0.8) / STEP)), Math.min(h - 1, Math.ceil((thing.y + r * 0.25) / STEP))];
            for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (land[y * w + x] < BARRED) land[y * w + x] = Math.max(land[y * w + x], 1 + steep);
        }
    }
    const mark = (line: MapLine, cost: Float32Array, value: number) => {
        const way = wayOf(line);
        for (let i = 1; i < way.length; i++) {
            const [a, b] = [way[i - 1], way[i]];
            const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / (STEP / 2)));
            for (let k = 0; k <= n; k++) {
                const x = Math.round((a[0] + ((b[0] - a[0]) * k) / n) / STEP);
                const y = Math.round((a[1] + ((b[1] - a[1]) * k) / n) / STEP);
                if (x >= 0 && y >= 0 && x < w && y < h) cost[y * w + x] = value;
            }
        }
    };
    for (const line of map.lines) {
        if (line.kind === "road" || line.kind === "rail") mark(line, land, 0.4);
        if (line.kind === "trail") mark(line, land, 0.6);
        if (line.kind === "river") mark(line, sea, 1.2);
        if (line.kind === "sea") mark(line, sea, 0.5);
    }
    last = { ground, turn, things: map.things, lines: map.lines, alone, land: { w, h, cost: land }, sea: { w, h, cost: sea } };
    return last;
}

/** The points between the two ends; none when one goes straight. */
export function findWay(ground: Ground, turn: number, map: WorldMap, from: P, to: P, medium: "land" | "sea" | "air"): P[] {
    if (medium === "air") return [];
    const { w, h, cost } = costsOf(ground, turn, map)[medium];
    const cell = ([x, y]: P) => Math.min(h - 1, Math.max(0, Math.round(y / STEP))) * w + Math.min(w - 1, Math.max(0, Math.round(x / STEP)));
    const start = cell(from);
    const goal = cell(to);
    const came = spread({ w, h }, [start], (_, j, far) => far * cost[j], goal).from;
    const cells: number[] = [];
    for (let i = goal; i >= 0; i = came[i]) cells.push(i);
    if (cells.length < 4) return [];
    const points = cells.reverse().map((i): P => [(i % w) * STEP, Math.floor(i / w) * STEP]);
    points[0] = from;
    points[points.length - 1] = to;
    return simpler(points, STEP * 0.9).slice(1, -1);
}
