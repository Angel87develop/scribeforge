/// The noises that give the ground its grain, in one square whose sides join.

import { rng } from "../random";

export const NOISE_SIZE = 512;
const SIZE = NOISE_SIZE;

let made: Uint8Array | null = null;

/** Red and green: soft clouds. Blue: fine grain. Alpha: cells, as in stones or
 *  leaves. */
export function noisePixels(): Uint8Array {
    if (made) return made;
    const data = new Uint8Array(SIZE * SIZE * 4);
    clouds(data, 0, 5);
    clouds(data, 1, 23);
    const r = rng(77);
    for (let i = 2; i < data.length; i += 4) data[i] = r() * 256;
    cells(data, 3);
    return (made = data);
}

const ease = (t: number) => t * t * (3 - 2 * t);

function clouds(data: Uint8Array, channel: number, seed: number) {
    const r = rng(seed);
    const sum = new Float32Array(SIZE * SIZE);
    for (let step = 64, weight = 1; step >= 2; step >>= 1, weight *= 0.56) {
        const n = SIZE / step;
        const grid = Float32Array.from({ length: n * n }, () => r() - 0.5);
        for (let y = 0; y < SIZE; y++) {
            const y0 = Math.floor(y / step);
            const y1 = (y0 + 1) % n;
            const fy = ease(y / step - y0);
            for (let x = 0; x < SIZE; x++) {
                const x0 = Math.floor(x / step);
                const x1 = (x0 + 1) % n;
                const fx = ease(x / step - x0);
                const top = grid[y0 * n + x0] * (1 - fx) + grid[y0 * n + x1] * fx;
                const low = grid[y1 * n + x0] * (1 - fx) + grid[y1 * n + x1] * fx;
                sum[y * SIZE + x] += (top + (low - top) * fy) * weight;
            }
        }
    }
    for (let i = 0; i < sum.length; i++) data[i * 4 + channel] = Math.max(0, Math.min(255, 127.5 + sum[i] * 190));
}

function cells(data: Uint8Array, channel: number) {
    const r = rng(131);
    const n = 24;
    const step = SIZE / n;
    const seeds = Array.from({ length: n * n }, () => [r(), r()] as const);
    for (let y = 0; y < SIZE; y++)
        for (let x = 0; x < SIZE; x++) {
            const cx = Math.floor(x / step);
            const cy = Math.floor(y / step);
            let first = 9;
            let second = 9;
            for (let j = -1; j <= 1; j++)
                for (let i = -1; i <= 1; i++) {
                    const [sx, sy] = seeds[((cy + j + n) % n) * n + ((cx + i + n) % n)];
                    const d = Math.hypot(cx + i + sx - x / step, cy + j + sy - y / step);
                    if (d < first) [first, second] = [d, first];
                    else if (d < second) second = d;
                }
            // Dark between two cells and round and light in the middle.
            const gap = Math.min(1, (second - first) * 3.2);
            data[(y * SIZE + x) * 4 + channel] = Math.max(0, Math.min(255, (1 - first * first * 0.75) * (0.45 + 0.55 * gap) * 255));
        }
}
