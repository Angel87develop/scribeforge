/// Drawings of lines and figures: rays, tiles, heights of the land, a maze,
/// a signal and a stroke of ink.

import { alpha, mix } from "../color";
import type { Box } from "../../lib/sheet";
import { clamp, curve, lerp, rngOf, type Art, type P, type Scene } from "./scene";

/** Rays and fans, as in the twenties. */
function deco(s: Scene) {
    const { c, w, h, spine, colors, scale } = s;
    const [ground, gold, second] = colors;
    c.fillStyle = ground;
    c.fillRect(0, 0, w, h);
    const page = ({ x, w: pw }: Box, out: number) => {
        // Up to the edge of the sheet on the outer side.
        const [left, right] = out > 0 ? [x, w] : [0, x + pw];
        c.save();
        c.beginPath();
        c.rect(left, 0, right - left, h);
        c.clip();
        const cx = x + pw / 2;
        const foot = h * 1.02;
        const rays = Math.round(34 / scale / 2) * 2 + 1;
        const reach = Math.hypot(pw, h) * 1.2;
        for (let i = 0; i < rays; i++) {
            const a = Math.PI + (i / rays) * Math.PI;
            const b = Math.PI + ((i + 0.5) / rays) * Math.PI;
            const g = c.createRadialGradient(cx, foot, 0, cx, foot, h * 1.1);
            g.addColorStop(0, mix(ground, second, 0.95));
            g.addColorStop(1, mix(ground, second, 0.12));
            c.fillStyle = g;
            c.beginPath();
            c.moveTo(cx, foot);
            c.lineTo(cx + Math.cos(a) * reach, foot + Math.sin(a) * reach);
            c.lineTo(cx + Math.cos(b) * reach, foot + Math.sin(b) * reach);
            c.fill();
        }
        c.strokeStyle = gold;
        // The steps of the sun at the foot.
        const radius = pw * 0.4 * scale;
        for (let i = 0; i < 5; i++) {
            const size = radius * (1 - i * 0.17);
            c.beginPath();
            c.arc(cx, foot, size, Math.PI, Math.PI * 2);
            c.fillStyle = i % 2 ? second : ground;
            c.fill();
            c.lineWidth = i ? 0.45 : 1.1;
            c.stroke();
            if (i % 2) continue;
            const marks = 24 - i * 4;
            for (let n = 0; n <= marks; n++) {
                const a = Math.PI + (n / marks) * Math.PI;
                c.beginPath();
                c.moveTo(cx + Math.cos(a) * size * 0.97, foot + Math.sin(a) * size * 0.97);
                c.lineTo(cx + Math.cos(a) * size * 0.87, foot + Math.sin(a) * size * 0.87);
                c.lineWidth = 0.5;
                c.stroke();
            }
        }
        // Fans at the corners above.
        for (const side of [-1, 1]) {
            const corner: P = [cx + (side * pw) / 2 - side * 9, 12];
            for (let i = 0; i < 4; i++) {
                c.beginPath();
                const size = pw * 0.15 * (1 - i * 0.24);
                c.arc(...corner, size, side > 0 ? Math.PI / 2 : 0, side > 0 ? Math.PI : Math.PI / 2);
                c.lineWidth = i ? 0.35 : 0.8;
                c.stroke();
            }
        }
        c.lineWidth = 1.2;
        c.strokeRect(x + 7, 10, pw - 14, h - 20);
        c.lineWidth = 0.4;
        c.strokeRect(x + 9, 12, pw - 18, h - 24);
        c.restore();
    };
    page(s.back, -1);
    page(s.front, 1);
    c.fillStyle = ground;
    c.fillRect(spine.x, 0, spine.w, h);
    c.fillStyle = gold;
    if (spine.w > 5) for (const y of [0.06, 0.066, 0.934, 0.94]) c.fillRect(spine.x, h * y, spine.w, 0.4);
}

/** Circles, halves and quarters in a grid. */
function tiles(s: Scene) {
    const { c, w, h, front, colors, r, scale } = s;
    c.fillStyle = colors[0];
    c.fillRect(0, 0, w, h);
    const size = front.w / Math.max(2, Math.round(4 / scale));
    const first = (front.x % size) - size;
    const top = s.front.y - size * 0.5;
    let before = "";
    for (let y = top; y < h; y += size)
        for (let x = first; x < w; x += size) {
            const under = r.pick(colors.filter((color) => color !== before));
            before = under;
            const rest = colors.filter((color) => color !== under);
            const [a, b] = [r.pick(rest), r.pick(rest)];
            c.save();
            c.beginPath();
            c.rect(x, y, size + 0.05, size + 0.05);
            c.clip();
            c.fillStyle = under;
            c.fillRect(x, y, size + 0.1, size + 0.1);
            c.translate(x + size / 2, y + size / 2);
            c.rotate((r.int(0, 3) * Math.PI) / 2);
            const half = size / 2;
            c.fillStyle = a;
            c.beginPath();
            const kind = r.int(0, 8);
            if (kind === 0) c.arc(-half, -half, size, 0, Math.PI / 2), c.lineTo(-half, -half);
            else if (kind === 1) {
                c.arc(0, -half, half, 0, Math.PI);
                c.moveTo(half, half);
                c.arc(0, half, half, 0, Math.PI, true);
            } else if (kind === 2) c.arc(0, 0, half * 0.8, 0, Math.PI * 2);
            else if (kind === 3) c.moveTo(-half, -half), c.lineTo(half, -half), c.lineTo(-half, half);
            else if (kind === 4) for (let i = 0; i < 4; i++) c.rect(-half, -half + (size / 4) * i, size, size / 8);
            else if (kind === 5) {
                for (let i = 0; i < 4; i++) {
                    c.beginPath();
                    c.arc(-half, -half, size * (1 - i * 0.25), 0, Math.PI / 2);
                    c.lineTo(-half, -half);
                    c.fillStyle = i % 2 ? under : i ? b : a;
                    c.fill();
                }
                c.beginPath();
            } else if (kind === 6) c.arc(0, half, half, Math.PI, 0);
            else if (kind === 7) {
                c.moveTo(0, -half);
                c.quadraticCurveTo(0, 0, half, 0);
                c.quadraticCurveTo(0, 0, 0, half);
                c.quadraticCurveTo(0, 0, -half, 0);
                c.quadraticCurveTo(0, 0, 0, -half);
            } else {
                for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
                    c.moveTo((dx * half) / 2 + half * 0.3, (dy * half) / 2);
                    c.arc((dx * half) / 2, (dy * half) / 2, half * 0.3, 0, Math.PI * 2);
                }
            }
            c.fill();
            if (kind === 2 || kind === 6) {
                c.fillStyle = b;
                c.beginPath();
                if (kind === 2) c.arc(0, 0, half * 0.36, 0, Math.PI * 2);
                else c.arc(0, half, half * 0.48, Math.PI, 0);
                c.fill();
            }
            c.restore();
        }
}

/** The heights of a land that does not exist. */
function contours(s: Scene) {
    const { c, w, h, colors, noise, scale } = s;
    const [ground, line, strong] = colors;
    c.fillStyle = ground;
    c.fillRect(0, 0, w, h);
    const cell = 1.1;
    const [nx, ny] = [Math.ceil(w / cell) + 2, Math.ceil(h / cell) + 2];
    const f = 0.62 / scale;
    const land = new Float32Array(nx * ny);
    const soft = (x: number, y: number) => noise.at(x * f, y * f);
    for (let y = 0; y < ny; y++)
        for (let x = 0; x < nx; x++) {
            // The mean of some points, without the small bumps.
            const [a, b] = [x * cell, y * cell];
            let sum = 0;
            for (let i = 0; i < 6; i++) sum += soft(a + Math.cos(i * 1.047) * 5.5 * scale, b + Math.sin(i * 1.047) * 5.5 * scale);
            land[y * nx + x] = sum / 6;
        }
    c.lineCap = "round";
    const levels = 34;
    for (let n = 1; n < levels; n++) {
        const at = n / levels;
        const main = n % 5 === 0;
        c.strokeStyle = main ? strong : line;
        c.lineWidth = main ? 0.42 : 0.2;
        c.beginPath();
        for (let y = 0; y < ny - 1; y++)
            for (let x = 0; x < nx - 1; x++) {
                const i = y * nx + x;
                const [a, b, d, e] = [land[i], land[i + 1], land[i + nx + 1], land[i + nx]];
                const lo = Math.min(a, b, d, e);
                if (lo > at || Math.max(a, b, d, e) <= at) continue;
                const cuts: P[] = [];
                const cut = (p: number, q: number, from: P, to: P) => {
                    if (p > at === q > at) return;
                    const k = (at - p) / (q - p);
                    cuts.push([lerp(from[0], to[0], k) * cell, lerp(from[1], to[1], k) * cell]);
                };
                cut(a, b, [x, y], [x + 1, y]);
                cut(b, d, [x + 1, y], [x + 1, y + 1]);
                cut(e, d, [x, y + 1], [x + 1, y + 1]);
                cut(a, e, [x, y], [x, y + 1]);
                for (let m = 0; m + 1 < cuts.length; m += 2) c.moveTo(...cuts[m]), c.lineTo(...cuts[m + 1]);
            }
        c.stroke();
    }
}

/** A maze and the way out of it. */
function maze(s: Scene) {
    const { c, w, h, front, cx, colors, seed, scale } = s;
    const [ground, wall, way] = colors;
    c.fillStyle = ground;
    c.fillRect(0, 0, w, h);
    const size = front.w / Math.max(6, Math.round(15 / scale));
    const [nx, ny] = [Math.ceil(w / size) + 2, Math.ceil(h / size) + 2];
    const [x0, y0] = [(front.x % size) - size, ((h / 2) % size) - size];
    const r = rngOf(seed);
    const from = new Int32Array(nx * ny).fill(-1);
    const start = (ny - 1) * nx + Math.floor((cx - x0) / size);
    // Each corner is reached from another one, without closing any ring. Now
    // and then it goes on from an old one, or the way out would never end.
    const stack = [start];
    from[start] = start;
    while (stack.length) {
        const n = r.chance(0.82) ? stack.length - 1 : r.int(0, stack.length - 1);
        const at = stack[n];
        const [x, y] = [at % nx, (at / nx) | 0];
        const next = [x > 0 && at - 1, x < nx - 1 && at + 1, y > 0 && at - nx, y < ny - 1 && at + nx].filter((n): n is number => n !== false && from[n] < 0);
        if (!next.length) {
            stack.splice(n, 1);
            continue;
        }
        const to = r.pick(next);
        from[to] = at;
        stack.push(to);
    }
    const center = (i: number): P => [x0 + ((i % nx) + 0.5) * size, y0 + (((i / nx) | 0) + 0.5) * size];
    c.strokeStyle = wall;
    c.lineCap = "square";
    c.lineWidth = size * 0.14;
    c.beginPath();
    for (let i = 0; i < nx * ny; i++) {
        const [x, y] = center(i);
        const half = size / 2;
        if (i % nx < nx - 1 && from[i] !== i + 1 && from[i + 1] !== i) c.moveTo(x + half, y - half), c.lineTo(x + half, y + half);
        if (i + nx < nx * ny && from[i] !== i + nx && from[i + nx] !== i) c.moveTo(x - half, y + half), c.lineTo(x + half, y + half);
    }
    c.stroke();
    // From the middle of the front to the way out, below.
    const goal = Math.floor((h * 0.5 - y0) / size) * nx + Math.floor((cx - x0) / size);
    const path: P[] = [];
    for (let i = goal; ; i = from[i]) {
        path.push(center(i));
        if (i === start) break;
    }
    c.strokeStyle = way;
    c.lineWidth = size * 0.3;
    c.lineCap = "round";
    c.lineJoin = "round";
    c.beginPath();
    path.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.stroke();
    c.fillStyle = way;
    c.beginPath();
    c.arc(...path[0], size * 0.42, 0, Math.PI * 2);
    c.fill();
}

/** Lines one over another that rise in the middle of the front. */
function pulse(s: Scene) {
    const { c, w, h, cx, front, colors, seed, noise, scale } = s;
    const [ground, line] = colors;
    c.fillStyle = ground;
    c.fillRect(0, 0, w, h);
    const count = 44;
    const r = rngOf(seed);
    for (let i = 0; i < count; i++) {
        const k = i / (count - 1);
        const y = lerp(h * 0.34, h * 0.8, k);
        const bumps = Array.from({ length: 5 }, () => ({ x: cx + r.off(front.w * 0.23) * scale, wide: r.in(0.03, 0.1) * front.w * scale, up: r.in(2, 17) * scale }));
        c.beginPath();
        c.moveTo(-3, y);
        for (let x = -2; x <= w + 2; x += 0.45) {
            let up = 0;
            for (const b of bumps) up += b.up * Math.exp(-(((x - b.x) / b.wide) ** 2));
            const near = Math.exp(-(((x - cx) / (front.w * 0.31)) ** 4));
            up += (noise.at(x * 9, i * 13.7) - 0.45) * lerp(0.7, 5, near);
            c.lineTo(x, y - Math.max(-0.4, up));
        }
        // Each one hides what is behind it.
        c.save();
        c.lineTo(w + 3, y + 14);
        c.lineTo(-3, y + 14);
        c.fillStyle = ground;
        c.fill();
        c.restore();
        c.strokeStyle = alpha(line, 0.95);
        c.lineWidth = 0.38;
        c.lineJoin = "round";
        c.stroke();
        // Not the sides nor what closes it.
        c.fillRect(-4, y + 0.6, w + 8, 14.2);
    }
}

/** A circle done with one stroke of a big brush. */
function ink(s: Scene) {
    const { c, w, h, cx, front, colors, r, noise, scale } = s;
    const [paper, black, dot] = colors;
    c.fillStyle = paper;
    c.fillRect(0, 0, w, h);
    const radius = front.w * 0.33 * scale;
    const cy = h * 0.47;
    const start = r.in(1.9, 2.7);
    const turn = Math.PI * 2 * r.in(0.9, 0.96);
    const wide = radius * 0.34;
    const hairs = 150;
    c.lineCap = "round";
    for (let i = 0; i < hairs; i++) {
        const k = i / (hairs - 1);
        const lane = (k - 0.5) * wide;
        const steps = 170;
        // Each hair runs out of ink at its own moment.
        const dry = 0.45 + noise.at(i * 4.1, 20) * 0.85;
        let on = false;
        c.strokeStyle = alpha(mix(black, paper, r.in(0, 0.1)), 0.93);
        c.lineWidth = (wide / hairs) * r.in(1.1, 2.6);
        c.beginPath();
        for (let n = 0; n <= steps; n++) {
            const t = n / steps;
            const a = start + t * turn;
            const press = 1.12 - t * 0.42 + Math.sin(t * 5 + 1) * 0.07;
            const d = radius + lane * press + (noise.at(Math.cos(a) * 40 + 90, Math.sin(a) * 40 + 90) - 0.5) * radius * 0.17 + t * radius * 0.05;
            const has = t < dry * 0.75 || noise.at(i * 3.3, t * 260) > 0.2 + (t - dry * 0.75) * 1.15;
            const begins = t > Math.abs(k - 0.5) * 0.07 * noise.at(i * 9, 3) * 3;
            const x = cx + Math.cos(a) * d;
            const y = cy + Math.sin(a) * d * 1.02;
            if (has && begins) {
                if (on) c.lineTo(x, y);
                else c.moveTo(x, y);
                on = true;
            } else on = false;
        }
        c.stroke();
    }
    // Drops that jump out of the brush.
    c.fillStyle = black;
    for (let i = 0; i < 46; i++) {
        const a = start + r.off(0.7) + (r.chance(0.4) ? turn : 0);
        const d = radius * r.in(1.22, 1.85);
        const size = r() ** 4 * 2.6 + 0.2;
        const [x, y] = [cx + Math.cos(a) * d, cy + Math.sin(a) * d];
        // Not where the spine and the title have their letters.
        if (x < front.x + 4 || y > cy + radius * 1.32) continue;
        const points: P[] = Array.from({ length: 9 }, (_, n) => {
            const b = (n / 9) * Math.PI * 2;
            const k = size * r.in(0.8, 1.15);
            return [x + Math.cos(b) * k, y + Math.sin(b) * k];
        });
        c.beginPath();
        curve(c, points, true);
        c.fill();
    }
    if (!dot || dot === paper) return;
    c.fillStyle = dot;
    c.beginPath();
    c.arc(cx + radius * 0.3, cy + radius * 0.22, radius * 0.2, 0, Math.PI * 2);
    c.fill();
}

/** Light that comes through: soft colours without any figure. */
function dusk(s: Scene) {
    const { c, w, h, front, colors, r, scale } = s;
    const last = colors.length - 1;
    const g = c.createLinearGradient(0, 0, w * 0.1, h);
    colors.forEach((color, i) => g.addColorStop(clamp(i / last), color));
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 14; i++) {
        const radius = front.w * r.in(0.35, 0.95) * scale;
        const [x, y] = [r.in(0, w), r.in(0, h)];
        const near = (y / h) * last + r.off(1.1);
        const color = colors[Math.round(clamp(near, 0, last))];
        const light = c.createRadialGradient(x, y, 0, x, y, radius);
        for (let n = 0; n <= 8; n++) light.addColorStop(n / 8, alpha(color, 0.6 * (1 - n / 8) ** 2));
        c.fillStyle = light;
        c.fillRect(0, 0, w, h);
    }
}

export const LINES: Art[] = [
    {
        id: "deco",
        name: "Golden rays",
        roles: ["Background", "Lines", "Rays"],
        palettes: [
            ["#101a1c", "#d8b25a", "#1f4a48"],
            ["#1a1023", "#e0b96a", "#4a2358"],
            ["#f2e8d2", "#2b2b2b", "#d9b98a"],
            ["#0f1730", "#d7dbe2", "#27407a"],
        ],
        paint: deco,
    },
    {
        id: "tiles",
        name: "Tiles",
        roles: ["First colour", "Second colour", "Third colour", "Fourth colour", "Fifth colour"],
        palettes: [
            ["#f2e6cf", "#d5472f", "#1f3a5f", "#e9a93a", "#2d7a78"],
            ["#14213d", "#e5e0d0", "#b23a48", "#f2a541", "#5c7a8a"],
            ["#f6d9c8", "#e07a5f", "#3d405b", "#81b29a", "#f2cc8f"],
            ["#efefec", "#1a1a1a", "#c4c2ba", "#8f1d21", "#6e6d68"],
        ],
        paint: tiles,
    },
    {
        id: "contours",
        name: "Contour lines",
        roles: ["Background", "Lines", "Main lines"],
        palettes: [
            ["#17302d", "#3f6a61", "#8fb09a"],
            ["#f1ead9", "#c7b898", "#8a6f45"],
            ["#1b1f2e", "#414b70", "#8c97c4"],
            ["#a83a28", "#c8604a", "#f0b79c"],
        ],
        paint: contours,
    },
    {
        id: "maze",
        name: "Maze",
        roles: ["Background", "Walls", "Way out"],
        palettes: [
            ["#efe7d6", "#23201c", "#c22f23"],
            ["#16181d", "#4a505c", "#f0c23c"],
            ["#1f3b4d", "#5f8799", "#f4efe1"],
            ["#e7c85a", "#2a2412", "#b4271f"],
        ],
        paint: maze,
    },
    {
        id: "pulse",
        name: "Signal",
        roles: ["Background", "Lines"],
        palettes: [
            ["#0b0b0c", "#f2f0ea"],
            ["#f3eee2", "#23262b"],
            ["#0d1b2e", "#7fe0d0"],
            ["#7a1420", "#ffe2cf"],
        ],
        paint: pulse,
    },
    {
        id: "ink",
        name: "Stroke of ink",
        roles: ["Paper", "Ink", "Dot"],
        palettes: [
            ["#f3eee3", "#191817", "#c3281d"],
            ["#101113", "#ece7db", "#c99a3b"],
            ["#e9ddc6", "#26344d", "#b5432e"],
            ["#b22a20", "#f7efe2", "#1c1a19"],
        ],
        paint: ink,
    },
    {
        id: "dusk",
        name: "Soft light",
        roles: ["Above", "Between", "Between", "Below"],
        palettes: [
            ["#27305c", "#8a5a8f", "#e58f7a", "#f7d9a3"],
            ["#0f2d3a", "#2d7377", "#a6c9a8", "#f4ecc8"],
            ["#2a1230", "#7a1f46", "#d94f43", "#f5a65b"],
            ["#e8dfd6", "#d6b8b0", "#a9b3b8", "#f5efe6"],
        ],
        paint: dusk,
    },
];
