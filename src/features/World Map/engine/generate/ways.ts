/// Rivers that always reach the sea, and roads that go around the mountains.

import type { P } from "../pen";
import type { Rng } from "../random";
import { STEP, type Field } from "./land";

/** The smallest first. */
class Heap {
    private readonly keys: number[] = [];
    private readonly items: number[] = [];
    get size() {
        return this.items.length;
    }
    push(key: number, item: number) {
        let i = this.items.length;
        this.keys.push(key);
        this.items.push(item);
        while (i > 0) {
            const up = (i - 1) >> 1;
            if (this.keys[up] <= this.keys[i]) break;
            this.swap(i, up);
            i = up;
        }
    }
    pop(): number {
        const top = this.items[0];
        const key = this.keys.pop()!;
        const item = this.items.pop()!;
        if (this.items.length) {
            this.keys[0] = key;
            this.items[0] = item;
            for (let i = 0; ; ) {
                const l = i * 2 + 1;
                let low = i;
                if (l < this.keys.length && this.keys[l] < this.keys[low]) low = l;
                if (l + 1 < this.keys.length && this.keys[l + 1] < this.keys[low]) low = l + 1;
                if (low === i) break;
                this.swap(i, low);
                i = low;
            }
        }
        return top;
    }
    private swap(a: number, b: number) {
        [this.keys[a], this.keys[b]] = [this.keys[b], this.keys[a]];
        [this.items[a], this.items[b]] = [this.items[b], this.items[a]];
    }
}

const AROUND = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const;

export interface Grid {
    w: number;
    h: number;
}

/** Goes out from some cells by the cheapest way: from where each one is
 *  reached, and at what cost. */
export function spread(field: Grid, starts: number[], cost: (from: number, to: number, far: number) => number, goal = -1) {
    const { w, h } = field;
    const best = new Float64Array(w * h).fill(Infinity);
    const from = new Int32Array(w * h).fill(-1);
    const heap = new Heap();
    for (const s of starts) (best[s] = 0), heap.push(0, s);
    const done = new Uint8Array(w * h);
    while (heap.size) {
        const i = heap.pop();
        if (done[i]) continue;
        done[i] = 1;
        if (i === goal) break;
        const x = i % w;
        const y = (i - x) / w;
        for (const [dx, dy] of AROUND) {
            const nx = x + dx;
            const ny = y + dy;
            if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
            const j = ny * w + nx;
            const price = best[i] + cost(i, j, dx && dy ? 1.414 : 1);
            if (price < best[j]) (best[j] = price), (from[j] = i), heap.push(price, j);
        }
    }
    return { best, from };
}

/** Fewer points, a little out of the grid, for the curve to pass through. */
function loosen(field: Field, cells: number[], r: Rng, every: number): P[] {
    const keep = cells.filter((_, i) => i === 0 || i === cells.length - 1 || i % every === 0);
    return keep.map((i, k): P => {
        const off = k === 0 || k === keep.length - 1 ? 0 : STEP * 0.55;
        return [(i % field.w) * STEP + r.off(off), Math.floor(i / field.w) * STEP + r.off(off)];
    });
}

export function makeRivers(field: Field, r: Rng, count: number): { points: P[]; long: number }[] {
    const { height, ridge } = field;
    const sea = [...height.keys()].filter((i) => height[i] <= 0);
    if (!sea.length) return [];
    // Climbing costs little, so each valley finds its own way to the coast.
    const grain = height.map(() => r.in(0.5, 1.8));
    const { best, from } = spread(field, sea, (i, j, far) => far * (grain[j] + Math.max(0, height[j] - height[i]) * 6 + ridge[j] * 4));
    const springs = [...height.keys()].filter((i) => height[i] > 0.12 && best[i] > 9).sort((a, b) => best[b] * (0.6 + ridge[b]) - best[a] * (0.6 + ridge[a]));
    const taken = new Set<number>();
    const rivers: { points: P[]; long: number }[] = [];
    for (const spring of springs) {
        if (rivers.length >= count) break;
        const sx = spring % field.w;
        const sy = Math.floor(spring / field.w);
        let crowded = false;
        for (const t of taken) if (Math.hypot((t % field.w) - sx, Math.floor(t / field.w) - sy) < 13) (crowded = true);
        if (crowded) continue;
        const cells: number[] = [];
        for (let i = spring; i >= 0; i = from[i]) {
            cells.push(i);
            // Joins the one that already runs here.
            if (taken.has(i) || height[i] <= -0.02) break;
        }
        if (cells.length < 8) continue;
        cells.forEach((i) => taken.add(i));
        rivers.push({ points: loosen(field, cells, r, 3), long: cells.length });
    }
    return rivers;
}

/** Joins the towns with the shortest set of roads. Water can only be crossed
 *  where there is no other way, and then there is no road. */
export function makeRoads(field: Field, towns: readonly P[], r: Rng): P[][] {
    if (towns.length < 2) return [];
    const { height, ridge, w } = field;
    const cell = ([x, y]: P) => Math.round(y / STEP) * w + Math.round(x / STEP);
    const joined = [towns[0]];
    const left = towns.slice(1);
    const roads: P[][] = [];
    const walked = new Set<number>();
    while (left.length) {
        let pair: [P, P] | null = null;
        let near = Infinity;
        for (const a of joined) for (const b of left) {
            const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
            if (d < near) (near = d), (pair = [a, b]);
        }
        const [a, b] = pair!;
        left.splice(left.indexOf(b), 1);
        joined.push(b);
        const goal = cell(b);
        const { best, from } = spread(field, [cell(a)], (_, j, far) => (height[j] <= 0.005 ? 400 : far * (walked.has(j) ? 0.35 : 1 + ridge[j] * 14 + r() * 0.25)), goal);
        if (best[goal] > 400) continue;
        const cells: number[] = [];
        for (let i = goal; i >= 0; i = from[i]) cells.push(i);
        cells.forEach((i) => walked.add(i));
        if (cells.length < 4) continue;
        const points = loosen(field, cells, r, 3);
        points[0] = b;
        points[points.length - 1] = a;
        roads.push(points);
    }
    return roads;
}
