/// Numbers that look random and are always the same for the same seed, so a
/// mountain keeps its shape each time the map is drawn.

export type Rng = {
    /** From 0 to 1. */
    (): number;
    /** Between two numbers. */
    in: (lo: number, hi: number) => number;
    /** A whole number, both ends included. */
    int: (lo: number, hi: number) => number;
    /** Around zero: from `-size` to `size`. */
    off: (size: number) => number;
    pick: <T>(list: readonly T[]) => T;
    chance: (p: number) => boolean;
};

export function rng(seed: number): Rng {
    let a = (seed * 0x9e3779b1) >>> 0 || 0x6d2b79f5;
    const next = () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    next();
    return Object.assign(next, {
        in: (lo: number, hi: number) => lo + (hi - lo) * next(),
        int: (lo: number, hi: number) => lo + Math.floor((hi - lo + 1) * next()),
        off: (size: number) => (next() * 2 - 1) * size,
        pick: <T>(list: readonly T[]) => list[Math.floor(next() * list.length)],
        chance: (p: number) => next() < p,
    });
}

/** A number of its own for a word. */
export function hash(text: string): number {
    let h = 2166136261;
    for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
    return h >>> 0;
}

const SIZE = 512;
const MASK = SIZE - 1;

/** A square of soft noise whose sides join, from 0 to 1. Looked up instead of
 *  worked out: the brushes ask for it once per pixel. */
export class NoiseTable {
    private readonly cells = new Float32Array(SIZE * SIZE);

    constructor(seed: number) {
        const r = rng(seed);
        const { cells } = this;
        let total = 0;
        for (let octave = 0, step = 64, weight = 1; octave < 5; octave++, step >>= 1, weight *= 0.55) {
            const n = SIZE / step;
            const grid = Float32Array.from({ length: n * n }, () => r());
            total += weight;
            for (let y = 0; y < SIZE; y++) {
                const gy = y / step;
                const y0 = gy | 0;
                const fy = ease(gy - y0);
                const a = y0 * n;
                const b = ((y0 + 1) % n) * n;
                for (let x = 0; x < SIZE; x++) {
                    const gx = x / step;
                    const x0 = gx | 0;
                    const x1 = (x0 + 1) % n;
                    const fx = ease(gx - x0);
                    const top = grid[a + x0] + (grid[a + x1] - grid[a + x0]) * fx;
                    const low = grid[b + x0] + (grid[b + x1] - grid[b + x0]) * fx;
                    cells[y * SIZE + x] += (top + (low - top) * fy) * weight;
                }
            }
        }
        // Use the whole range: the sum of octaves keeps near the middle.
        for (let i = 0; i < cells.length; i++) cells[i] = Math.min(1, Math.max(0, (cells[i] / total - 0.5) * 1.9 + 0.5));
    }

    /** At any point; the square repeats every 512. */
    at(x: number, y: number): number {
        const x0 = Math.floor(x);
        const y0 = Math.floor(y);
        const fx = x - x0;
        const fy = y - y0;
        const { cells } = this;
        const a = (y0 & MASK) * SIZE;
        const b = ((y0 + 1) & MASK) * SIZE;
        const i = x0 & MASK;
        const j = (x0 + 1) & MASK;
        const top = cells[a + i] + (cells[a + j] - cells[a + i]) * fx;
        const low = cells[b + i] + (cells[b + j] - cells[b + i]) * fx;
        return top + (low - top) * fy;
    }
}

const ease = (t: number) => t * t * (3 - 2 * t);
