/// Branches and flowers that come in from the sides and leave the middle of
/// each page free.

import type { Rng } from "../../../World Map/engine/random";
import { alpha, mix } from "../color";
import { curve, leaf, lerp, rngOf, type Art, type P, type Scene } from "./scene";

/** A branch from `from`, towards `angle`, and its leaves. */
function branch(c: CanvasRenderingContext2D, r: Rng, from: P, angle: number, long: number, color: string, dark: string, kind: number) {
    const bend = r.off(0.9);
    const points: P[] = [];
    let [x, y] = from;
    let a = angle;
    const steps = 24;
    for (let i = 0; i <= steps; i++) {
        points.push([x, y]);
        a += bend / steps;
        x += (Math.cos(a) * long) / steps;
        y += (Math.sin(a) * long) / steps;
    }
    c.strokeStyle = dark;
    c.lineCap = "round";
    c.lineWidth = Math.max(0.3, long * 0.009);
    c.beginPath();
    curve(c, points);
    c.stroke();
    const vein = alpha(dark, 0.45);
    const pairs = kind === 1 ? 11 : kind === 2 ? 15 : 7;
    for (let i = 1; i <= pairs; i++) {
        const k = i / (pairs + 0.6);
        const n = Math.min(steps - 1, Math.round(k * steps));
        const way = Math.atan2(points[n + 1][1] - points[n][1], points[n + 1][0] - points[n][0]);
        const size = long * (kind === 1 ? 0.2 : kind === 2 ? 0.17 : 0.31) * (0.55 + Math.sin(Math.PI * Math.min(1, k + 0.12)) * 0.6);
        for (const side of [-1, 1]) {
            const open = side * lerp(1.15, 0.5, k) + r.off(0.12);
            const shade = mix(color, r.chance(0.5) ? dark : "#ffffff", r.in(0, 0.13));
            if (kind === 2) leaf(c, points[n], way + open * 1.1, size, size * 0.22, shade);
            else leaf(c, points[n], way + open, size, size * (kind === 1 ? 0.62 : 0.5), shade, vein);
        }
    }
    const thin = kind === 2;
    leaf(c, points[steps], a, long * (thin ? 0.11 : 0.2), long * (thin ? 0.025 : 0.09), color, thin ? undefined : vein);
}

function flower(c: CanvasRenderingContext2D, r: Rng, [x, y]: P, size: number, color: string, heart: string) {
    const petals = r.int(5, 8);
    const turn = r() * 6;
    for (const [k, tint] of [
        [1, 0],
        [0.66, 0.28],
    ]) {
        for (let i = 0; i < petals; i++) {
            c.save();
            c.translate(x, y);
            c.rotate(turn + (i / petals) * Math.PI * 2 + (k < 1 ? Math.PI / petals : 0));
            c.fillStyle = mix(color, "#ffffff", tint + r.in(0, 0.08));
            c.beginPath();
            c.ellipse(size * 0.55 * k, 0, size * 0.5 * k, (size * 1.35 * k) / petals + size * 0.07, 0, 0, Math.PI * 2);
            c.fill();
            c.strokeStyle = alpha(mix(color, "#000000", 0.4), 0.35);
            c.lineWidth = size * 0.014;
            c.stroke();
            c.restore();
        }
    }
    c.fillStyle = heart;
    c.beginPath();
    c.arc(x, y, size * 0.17, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = mix(heart, "#ffffff", 0.45);
    for (let i = 0; i < 14; i++) {
        const a = r() * 7;
        const d = r.in(0.08, 0.22) * size;
        c.beginPath();
        c.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, size * 0.025, 0, Math.PI * 2);
        c.fill();
    }
}

function garden(s: Scene) {
    const { c, w, h, colors, seed, scale } = s;
    const [ground, first, second, petals, heart] = colors;
    c.fillStyle = ground;
    c.fillRect(0, 0, w, h);
    [s.back, s.front].forEach((page, n) => {
        const r = rngOf(seed * 7 + n);
        const { w: pw, h: ph } = page;
        // A place of its border, from the top left corner, and the way inside.
        const around = (d: number): [P, number] => {
            const at = ((d % 1) + 1) % 1;
            const run = at * 2 * (pw + ph);
            if (run < pw) return [[page.x + run, -2], Math.PI / 2];
            if (run < pw + ph) return [[page.x + pw + 2, run - pw + page.y], Math.PI];
            if (run < pw * 2 + ph) return [[page.x + pw * 2 + ph - run, h + 2], -Math.PI / 2];
            return [[page.x - 2, page.y + pw * 2 + ph * 2 - run], 0];
        };
        c.save();
        c.beginPath();
        // The middle of the spine is for its letters.
        const free = s.spine.w * 0.3;
        if (n) c.rect(s.spine.x + s.spine.w - (s.spine.w - free) / 2, 0, w, h);
        else c.rect(0, 0, s.spine.x + (s.spine.w - free) / 2, h);
        c.clip();
        // More room on the back, for what the book is about.
        const reach = n ? 1 : 0.66;
        // Next to the spine, the branches of the top and the bottom step back
        // and lean away from it.
        const lean = ([x, y]: P, way: number, long: number): [P, number] => {
            const off = r.off(0.65);
            const gap = Math.abs(x - (n ? page.x : page.x + pw));
            if (Math.abs(way) < 1 || Math.abs(way) > 2 || gap > long * 0.8) return [[x, y], way + off];
            const step = Math.max(0, long * 0.35 - gap);
            return [[n ? x + step : x - step, y], way + Math.abs(off) * (way > 0 === n > 0 ? -1 : 1) * 1.3];
        };
        for (let layer = 0; layer < 3; layer++) {
            const count = Math.round([30, 25, 19][layer] / scale);
            for (let i = 0; i < count; i++) {
                const [at, way] = around((i + r.off(0.3)) / count);
                // More leaves at two corners, one in front of the other.
                const corner = Math.abs(Math.cos((((i / count) * 2 + 0.06) % 1) * Math.PI));
                const long = pw * [0.36, 0.3, 0.24][layer] * (0.55 + corner * 0.55) * scale * reach * r.in(0.8, 1.15);
                const color = layer === 0 ? mix(ground, first, 0.42) : r.chance(0.6) ? first : second;
                branch(c, r, ...lean(at, way, long), long, color, mix(color, layer ? ground : "#000000", layer ? 0.42 : 0.12), r.int(0, 2));
            }
        }
        for (let i = 0; i < 12 / scale; i++) {
            const [at, way] = around(r.chance(0.5) ? r.off(0.11) : 0.5 + r.off(0.11));
            const deep = pw * r.in(0.04, 0.17);
            flower(c, r, [at[0] + Math.cos(way) * deep, at[1] + Math.sin(way) * deep], pw * r.in(0.045, 0.105) * scale, petals, heart);
        }
        c.restore();
    });
}

export const GARDEN: Art = {
    id: "garden",
    name: "Garden",
    roles: ["Background", "Leaves", "Other leaves", "Flowers", "Hearts"],
    palettes: [
        ["#f6eee0", "#4f6b4a", "#8fa06a", "#d9705f", "#e8b04a"],
        ["#14241f", "#4e7d62", "#a3b27a", "#e9b7a1", "#f0c75e"],
        ["#1d2440", "#4b6a97", "#8fb0b8", "#f1e4d0", "#d98f4e"],
        ["#f3d9d2", "#8d5a64", "#b98a7c", "#fff6ee", "#c99a3b"],
    ],
    paint: garden,
};
