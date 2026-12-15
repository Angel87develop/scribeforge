/// Mountains, hills, dunes and rocks.

import { between, lerp, smooth, type P, type Pen } from "../pen";
import type { Stamp } from "./stamp";

interface Peak {
    x?: number;
    /** Half of the width. */
    w?: number;
    h: number;
    /** How broken the edges are. */
    rough?: number;
    /** Part of the height with snow. */
    snow?: number;
    /** Top without a point: for volcanoes and mesas, half its width. */
    flat?: number;
    foot?: number;
}

/** One mountain, lit from the left. */
function peak(p: Pen, { x = 0, w = 48, h, rough = 0.1, snow = 0, flat = 0, foot = 0 }: Peak) {
    const { r } = p;
    const top: P = [x + r.off(w * 0.12), foot - h];
    const l: P = [x - w * r.in(0.94, 1.06), foot + r.in(0, 3)];
    const q: P = [x + w * r.in(0.94, 1.06), foot + r.in(0, 3)];
    const topL: P = flat ? [top[0] - flat, top[1] + r.off(2)] : top;
    const topR: P = flat ? [top[0] + flat, top[1] + r.off(2)] : top;
    // Each side bends inwards, as a slope of loose stone does.
    const bendL: P = between(between(l, topL, 0.5), [x, foot], 0.12);
    const bendR: P = between(between(q, topR, 0.5), [x, foot], 0.12);
    const left = [...p.jag(l, bendL, rough * 0.8, 3), ...p.jag(bendL, topL, rough, 3)];
    const right = [...p.jag(topR, bendR, rough, 3), ...p.jag(bendR, q, rough * 0.8, 3)];
    const rim = flat ? smooth([topL, [top[0], top[1] + flat * 0.28], topR], false, 4) : [top];
    const outline: P[] = [...left, ...rim, ...right];

    // The ridge that comes down towards us parts the light from the shadow.
    const down: P = [x + w * r.in(0.02, 0.22), foot + 4];
    const m1 = between(topR, down, r.in(0.28, 0.36));
    const m2 = between(topR, down, r.in(0.58, 0.68));
    const ridge = [
        ...p.jag(topR, [m1[0] + r.in(2, w * 0.14), m1[1]], rough * 0.9, 2),
        ...p.jag([m1[0] + r.in(2, w * 0.14), m1[1]], [m2[0] - r.in(0, w * 0.12), m2[1]], rough * 0.9, 2),
        ...p.jag([m2[0] - r.in(0, w * 0.12), m2[1]], down, rough * 0.9, 2),
    ];
    const dark: P[] = [...ridge, [down[0] + w, foot + 14], ...[...right].reverse()];

    const solid = p.look.hatch ? 0.9 : 0.12;
    p.fill(outline, "stone", { to: p.look.id === "paint" ? "#93905f" : undefined, fade: solid, line: false });
    // Light on the faces that look left, stronger near the top.
    p.shine(outline, [topL, m1, between(l, m2, 0.35), between(topL, l, 0.75)], 0.2);
    p.shine(outline, [topL, between(topR, m1, 0.6), between(topL, l, 0.4)], 0.22);
    p.shade(outline, dark, { k: 0.46, angle: 1.05, gap: Math.max(3.4, w * 0.085), fade: 0.3 });

    if (snow) {
        const s = h * snow;
        const cap: P[] = [];
        const n = 9;
        for (let i = 0; i <= n; i++) {
            const k = i / n;
            const deep = s * (i % 2 ? r.in(0.85, 1.25) : r.in(0.45, 0.7));
            cap.push([lerp(x - w * 1.05, x + w * 1.05, k), top[1] + deep + Math.abs(k - 0.5) * s * 0.5]);
        }
        const white: P[] = [[x - w * 1.2, top[1] - 20], [x + w * 1.2, top[1] - 20], ...cap.reverse()];
        clipped(p, outline, () => {
            p.fill(white, "snow", { line: false, a: p.look.hatch ? 0.85 : 0.96 });
            if (!p.look.hatch) p.shade(white, dark, { k: 0.17 });
            p.line(cap, 0.45, { a: p.look.hatch ? 0.5 : 0.22 });
        });
    }

    // Smaller ridges on both sides.
    const small = Math.round(h / 17);
    for (let i = 0; i < small && p.sees(5); i++) {
        const k = (i + r.in(0.5, 0.95)) / (small + 0.4);
        const from = between(topR, down, k * 0.85 + 0.05);
        const side = i % 2 ? 1 : -1;
        const len = w * r.in(0.16, 0.36) * (0.45 + k);
        const to: P = [from[0] + side * len, from[1] + len * r.in(0.85, 1.25)];
        const fold = p.jag(from, to, 0.13, 2);
        if (!p.look.hatch) p.shade(outline, [...fold, between(from, down, 0.28)], { k: side > 0 ? 0.2 : 0.16 });
        p.line(fold, 0.62, { a: side > 0 ? 0.7 : 0.5 });
    }
    p.line(ridge, 0.85, { a: 0.85 });
    p.line(left, 1.05);
    if (flat) p.line(rim, 0.8);
    p.line(right, 1.2);
    return { top, outline, dark, rim };
}

function clipped(p: Pen, shape: readonly P[], draw: () => void) {
    p.c.save();
    p.c.beginPath();
    shape.forEach(([x, y], i) => (i ? p.c.lineTo(x, y) : p.c.moveTo(x, y)));
    p.c.closePath();
    p.c.clip();
    draw();
    p.c.restore();
}

/** Grass and stones that tie the foot of something to the ground. */
function footing(p: Pen, x0: number, x1: number, y = 2) {
    if (!p.sees(3)) return;
    for (let i = 0; i < 5; i++) {
        const x = p.r.in(x0, x1);
        const w = p.r.in(3, 8);
        p.line([[x, y + p.r.in(0, 3)], [x + w / 2, y + p.r.in(0.5, 3.5)], [x + w, y + p.r.in(0, 3)]], 0.5, { a: 0.4 });
    }
}

interface Mound {
    x?: number;
    w: number;
    h: number;
    foot?: number;
    stuff?: "leaf" | "earth" | "sand" | "snow";
}

function mound(p: Pen, { x = 0, w, h, foot = 0, stuff = "leaf" }: Mound) {
    const { r } = p;
    const lean = r.off(w * 0.16);
    const top = smooth(
        [
            [x - w, foot + r.in(0, 2)],
            [x - w * 0.62, foot - h * r.in(0.4, 0.56)],
            [x + lean, foot - h],
            [x + w * 0.62, foot - h * r.in(0.4, 0.56)],
            [x + w, foot + r.in(0, 2)],
        ],
        false,
        7,
    );
    p.fill(top, stuff, { fade: p.look.hatch ? 0.9 : 0.05, line: false, a: 0.96 });
    const dark: P[] = [[x + lean, foot - h - 2], [x + lean + w * 0.16, foot - h * 0.5], [x + lean + w * 0.08, foot + 4], [x + w * 1.1, foot + 6], [x + w * 1.1, foot - h]];
    p.shade(top, dark, { k: 0.28, angle: 1.25, gap: 4.6, fade: 0.25 });
    p.line(top, 1.05);
    for (let i = 0; i < 3 && p.sees(4); i++) {
        const k = r.in(0.15, 0.8);
        const bx = x + lean + r.in(-0.45, 0.3) * w;
        const by = foot - h * (1 - k) * 0.7;
        p.line([[bx, by], [bx + 2.5, by + 3.5], [bx + 3.5, by + 8]], 0.5, { a: 0.45 });
    }
}

const mountain = (p: Pen) => {
    p.ground(14, 1, 54, 9, 0.22);
    peak(p, { h: p.r.in(64, 80) });
    p.fade(-4, 7);
    footing(p, -38, 34);
};

const snowy = (p: Pen) => {
    p.ground(14, 1, 54, 9, 0.22);
    peak(p, { h: p.r.in(72, 88), snow: p.r.in(0.36, 0.5), rough: 0.12 });
    p.fade(-4, 7);
    footing(p, -38, 34);
};

const sharp = (p: Pen) => {
    const { r } = p;
    p.ground(10, 1, 46, 8, 0.22);
    const n = r.int(2, 3);
    for (let i = 0; i < n; i++) {
        const side = i % 2 ? 1 : -1;
        peak(p, { x: side * r.in(16, 24), w: r.in(18, 23), h: r.in(46, 66), rough: 0.1, foot: -5 + i });
    }
    peak(p, { x: r.off(6), w: 30, h: r.in(88, 104), rough: 0.1, foot: 0 });
    p.fade(-4, 7);
    footing(p, -34, 30);
};

const range = (snow: number) => (p: Pen) => {
    const { r } = p;
    p.ground(6, 0, 92, 12, 0.2);
    const peaks = [
        { x: -56, h: r.in(40, 52), foot: -8 },
        { x: 54, h: r.in(44, 58), foot: -8 },
        { x: r.in(-26, -16), h: r.in(64, 78), foot: -5 },
        { x: r.in(18, 30), h: r.in(54, 66), foot: -2 },
        { x: r.in(-60, -46), h: r.in(30, 40), foot: 2 },
        { x: r.off(8), h: r.in(34, 46), foot: 4 },
    ];
    for (const k of peaks) peak(p, { ...k, w: k.h * r.in(0.56, 0.68), snow: k.h > 50 ? snow : 0, rough: 0.12 });
    p.fade(0, 10);
    footing(p, -70, 66, 5);
};

const volcano = (p: Pen) => {
    const { r } = p;
    p.ground(14, 1, 60, 9, 0.24);
    const flat = r.in(11, 14);
    const h = r.in(58, 68);
    const { top, rim } = peak(p, { w: 56, h, flat, rough: 0.07 });
    const back = smooth([rim[0], [top[0], top[1] - 4], rim[rim.length - 1]], false, 4);
    const mouth = [...back, ...[...rim].reverse()];
    p.fill(mouth, "dark", { line: false, a: 0.9 });
    p.fill(p.oval(top[0], top[1] + 1, flat * 0.7, 2), "lava", { line: false });
    p.line(back, 0.8);
    // Lava down the side that faces us.
    for (const side of [-1, 1]) {
        const x = top[0] + side * flat * 0.45;
        const end: P = [x + side * r.in(8, 16), top[1] + h * r.in(0.45, 0.72)];
        const way = smooth(p.jag([x, top[1] + 3], end, 0.16, 2), false, 4);
        if (p.look.hatch) p.line(way, 1.1);
        else {
            p.line(way, 2.4, { color: p.color("lava") });
            p.line(way, 0.9, { color: p.color("fire") });
        }
    }
    // Smoke.
    const puffs = r.int(4, 5);
    for (let i = puffs - 1; i >= 0; i--) {
        const k = i / puffs;
        const size = 6 + k * 13;
        p.fill(p.blob(top[0] + 4 + k * 26 + r.off(3), top[1] - 8 - k * 26, size, size * 0.72, 6, 0.24), p.look.id === "paint" ? "#b8b0a8" : "stone", {
            line: 0.6,
            a: p.look.hatch ? 0.9 : 0.8 - k * 0.3,
        });
    }
    p.fade(-4, 7);
    footing(p, -44, 40);
};

const mesa = (p: Pen) => {
    const { r } = p;
    p.ground(12, 1, 56, 8, 0.24);
    const part = (x: number, w: number, h: number, foot: number) => {
        const a: P = [x - w, foot];
        const b: P = [x - w * 0.78, foot - h * 0.42];
        const c: P = [x - w * 0.72, foot - h];
        const d: P = [x + w * 0.72, foot - h + r.off(2)];
        const e: P = [x + w * 0.8, foot - h * 0.42];
        const f: P = [x + w, foot];
        const shape = [...p.jag(a, b, 0.06, 2), ...p.jag(b, c, 0.06, 2), ...p.jag(c, d, 0.025, 3), ...p.jag(d, e, 0.06, 2), ...p.jag(e, f, 0.06, 2)];
        p.fill(shape, "earth", { to: p.look.id === "paint" ? "#c08a5a" : undefined, fade: p.look.hatch ? 0.9 : 0.3, line: false });
        p.shade(shape, [[x + w * 0.3, foot - h - 2], [x + w * 0.22, foot + 4], [x + w * 1.1, foot + 4], [x + w * 1.1, foot - h - 4]], { k: 0.34, angle: 1.4, gap: 4, fade: 0.4 });
        for (let i = 0; i < 4 && p.sees(3); i++) {
            const bx = lerp(x - w * 0.6, x + w * 0.62, (i + r.in(0.2, 0.8)) / 4);
            p.line([[bx, foot - h + 4], [bx + r.off(2), foot - h * 0.7], [bx + r.off(2), foot - h * 0.45]], 0.6, { a: 0.6 });
        }
        for (const k of [0.8, 0.6]) p.line(p.jag([x - w * 0.74, foot - h * k], [x + w * 0.74, foot - h * k], 0.02, 3), 0.4, { a: 0.45 });
        p.line(p.jag([x - w * 0.8, foot - h * 0.42], [x + w * 0.8, foot - h * 0.42], 0.03, 3), 0.6, { a: 0.6 });
        p.line(shape, 1.05);
    };
    if (r.chance(0.6)) part(r.in(26, 34), 18, r.in(22, 30), -4);
    part(-8, 40, r.in(38, 48), 0);
    p.fade(-3, 6);
};

const hill = (p: Pen) => {
    p.ground(8, 1, 46, 6, 0.18);
    mound(p, { w: 44, h: p.r.in(22, 30) });
};

const hills = (stuff: Mound["stuff"]) => (p: Pen) => {
    const { r } = p;
    p.ground(8, 1, 62, 8, 0.16);
    mound(p, { x: r.in(-36, -26), w: 28, h: r.in(18, 25), foot: -7, stuff });
    mound(p, { x: r.in(24, 36), w: 26, h: r.in(15, 22), foot: -6, stuff });
    mound(p, { x: r.in(-6, 6), w: 34, h: r.in(20, 27), foot: 0, stuff });
};

const dunes = (p: Pen) => {
    const { r } = p;
    for (const [x, y, w, h] of [
        [r.in(-30, -20), -15, 30, 13],
        [r.in(18, 32), -9, 34, 16],
        [r.in(-18, -6), 0, 42, 18],
    ] as const) {
        // One side long and soft, the other one short and dark.
        const crest: P = [x + w * 0.28, y - h];
        const front = smooth([[x - w, y], [x - w * 0.3, y - h * 0.55], crest], false, 8);
        const back = smooth([crest, [x + w * 0.42, y - h * 0.35], [x + w * 0.95, y]], false, 6);
        const shape = [...front, ...back];
        p.fill(shape, "sand", { fade: p.look.hatch ? 0.9 : 0.15, line: false });
        const fold = smooth([crest, [x + w * 0.16, y - h * 0.5], [x + w * 0.34, y + 1]], false, 5);
        p.shade(shape, [...fold, [x + w, y + 2], ...[...back].reverse()], { k: 0.26, angle: 1.0, gap: 3.6, fade: 0.5 });
        p.line(front, 0.9);
        p.line(back, 1);
        p.line(fold, 0.6, { a: 0.7 });
    }
};

const cliff = (p: Pen) => {
    const { r } = p;
    const n = 7;
    const rim: P[] = [];
    for (let i = 0; i <= n; i++) rim.push([lerp(-54, 54, i / n), -26 + Math.sin(i * 1.3 + r.in(0, 1)) * 4 + r.off(3)]);
    const edge = smooth(rim, false, 4);
    const low = edge.map(([x, y], i): P => [x + 2, y + 24 + Math.sin(i * 0.8) * 3 + r.off(1.5)]);
    const shape = [...edge, ...[...low].reverse()];
    p.fill(shape, "stone", { to: p.look.id === "paint" ? "#6d6459" : undefined, line: false });
    p.shade(shape, shape, { k: 0.12, angle: 1.5, gap: 5 });
    for (let i = 1; i < edge.length - 1; i += 2) {
        if (!p.sees(3)) break;
        const [x, y] = edge[i];
        const k = r.in(0.5, 0.95);
        p.line(p.jag([x, y], [low[i][0] + r.off(2), lerp(y, low[i][1], k)], 0.1, 2), 0.6, { a: 0.75 });
    }
    p.line(edge, 1.3);
    p.line(low, 0.7, { a: 0.7 });
};

/** One stone with its sides. */
function rock(p: Pen, x: number, y: number, w: number, h: number) {
    const { r } = p;
    const shape: P[] = [
        [x - w, y],
        [x - w * r.in(0.8, 0.95), y - h * r.in(0.45, 0.65)],
        [x - w * r.in(0.25, 0.5), y - h],
        [x + w * r.in(0.2, 0.45), y - h * r.in(0.86, 1)],
        [x + w * r.in(0.8, 0.95), y - h * r.in(0.4, 0.6)],
        [x + w, y],
    ];
    const mid: P = [x + w * r.in(0, 0.2), y - h * r.in(0.5, 0.62)];
    p.fill(shape, "stone", { line: false });
    p.shade(shape, [shape[3], mid, [x + w * 0.14, y], [x + w, y], shape[4]], { k: 0.36, angle: 1.2, gap: 3.4 });
    p.shine(shape, [shape[2], shape[3], mid, shape[1]], 0.2);
    p.line([shape[1], mid, shape[3]], 0.6, { a: 0.7 });
    p.line([mid, [x + w * 0.14, y]], 0.6, { a: 0.7 });
    p.line([...shape, shape[0]], 1);
}

const rocks = (p: Pen) => {
    const { r } = p;
    p.ground(4, 0, 44, 7, 0.26);
    rock(p, r.in(-26, -20), -7, 15, r.in(18, 24));
    rock(p, r.in(14, 22), -6, 20, r.in(24, 34));
    rock(p, r.in(-8, 0), 0, 17, r.in(14, 20));
    rock(p, r.in(28, 36), 2, 9, r.in(8, 12));
    footing(p, -36, 34, 1);
};

const cave = (p: Pen) => {
    const { r } = p;
    p.ground(10, 1, 50, 8, 0.24);
    const { outline } = peak(p, { w: 48, h: r.in(50, 58), flat: 9, rough: 0.12 });
    const mouth: P[] = [...p.jag([-15, 1], [-13, -14], 0.1, 2), ...smooth([[-13, -14], [-7, -24], [1, -27], [9, -22], [13, -12]], false, 3), ...p.jag([13, -12], [14, 1], 0.1, 2)];
    clipped(p, outline, () => undefined);
    p.fill(mouth, "dark", { line: 1.2 });
    for (let i = 0; i < 4 && p.sees(2.4); i++) {
        const x = lerp(-9, 9, i / 3);
        const t = -24 + Math.abs(i - 1.5) * 2.4;
        p.fill([[x - 1.6, t], [x + 1.6, t], [x, t + r.in(4, 8)]], "stoneDark", { line: 0.4 });
    }
    footing(p, -38, 34);
};

const crater = (p: Pen) => {
    const { r } = p;
    const ring = (k: number, amount: number) => p.blob(0, -14, 46 * k, 20 * k, 11, amount);
    const out = ring(1, 0.1);
    p.fill(out, "earth", { line: 0.9, a: p.look.hatch ? 0.9 : 0.8 });
    const inner = smooth(p.oval(0, -13, 31, 12).filter((_, i) => i % 3 === 0).map(([x, y]): P => [x + r.off(1.5), y + r.off(1)]), true, 4);
    p.fill(inner, "stoneDark", { line: 0.9 });
    p.shade(inner, [[-40, -30], [40, -30], [20, -14], [-20, -14]], { k: 0.4, angle: 1.4, gap: 3.2 });
    for (let i = 0; i < 13 && p.sees(4); i++) {
        const a = (i / 13) * 6.28 + r.off(0.15);
        p.line([[Math.cos(a) * 34, -13 + Math.sin(a) * 14], [Math.cos(a) * 42, -14 + Math.sin(a) * 18]], 0.55, { a: 0.65 });
    }
};

const crystals = (p: Pen) => {
    const { r } = p;
    p.ground(4, 0, 34, 7, 0.28);
    const shard = (x: number, y: number, w: number, h: number, lean: number) => {
        const tip: P = [x + lean, y - h];
        const a: P = [x - w + lean * 0.75, y - h * 0.76];
        const b: P = [x + w + lean * 0.75, y - h * 0.7];
        const shape: P[] = [[x - w, y], a, tip, b, [x + w, y]];
        const edge: P = [x + w * 0.2 + lean * 0.72, y - h * 0.66];
        p.fill(shape, "glass", { line: false });
        p.shade(shape, [tip, edge, [x + w * 0.2, y], [x + w, y], b], { k: 0.3, angle: 1.35, gap: 3 });
        p.shine(shape, [a, tip, edge], 0.4);
        p.line([tip, edge, [x + w * 0.2, y]], 0.6, { a: 0.7 });
        p.line([a, edge, b], 0.6, { a: 0.7 });
        p.line([...shape, shape[0]], 1);
    };
    shard(-18, -4, 6, r.in(28, 38), -14);
    shard(20, -4, 7, r.in(32, 42), 15);
    shard(-2, -4, 9, r.in(56, 68), r.off(3));
    shard(-11, 1, 5, r.in(20, 28), -7);
    shard(10, 2, 6, r.in(22, 30), 6);
};

const spire = (p: Pen) => {
    const { r } = p;
    p.ground(6, 0, 32, 6, 0.26);
    for (const [x, w, h, y] of [[-16, 9, r.in(36, 50), -4], [14, 10, r.in(44, 58), -3], [-2, 12, r.in(70, 86), 0]] as const) {
        const l = p.jag([x - w, y], [x - w * 0.45, y - h], 0.07, 4);
        const t = p.jag([x - w * 0.45, y - h], [x + w * 0.5, y - h + r.off(3)], 0.2, 2);
        const q = p.jag([x + w * 0.5, y - h], [x + w, y], 0.07, 4);
        const shape = [...l, ...t, ...q];
        p.fill(shape, "stone", { to: p.look.id === "paint" ? "#8b8465" : undefined, line: false });
        p.shade(shape, [[x + w * 0.1, y - h - 3], [x + w * 0.2, y + 2], [x + w * 1.2, y + 2], [x + w, y - h - 3]], { k: 0.36, angle: 1.45, gap: 3.4 });
        for (let i = 0; i < 4 && p.sees(3); i++) {
            const ly = y - h * r.in(0.15, 0.9);
            p.line([[x - w * 0.5, ly], [x, ly + 1.5], [x + w * 0.4, ly]], 0.5, { a: 0.5 });
        }
        p.line(shape, 1);
    }
    footing(p, -26, 24, 1);
};

export const RELIEF: Stamp[] = [
    { id: "mountain", name: "Mountain", group: "relief", size: 170, box: [-58, -90, 58, 12], main: ["stone"], draw: mountain },
    { id: "snowy-mountain", name: "Snowy mountain", group: "relief", size: 180, box: [-58, -98, 58, 12], main: ["stone"], draw: snowy },
    { id: "sharp-peak", name: "Sharp peak", group: "relief", size: 170, box: [-50, -114, 50, 12], main: ["stone"], draw: sharp },
    { id: "range", name: "Mountain range", group: "relief", size: 190, box: [-100, -92, 100, 16], main: ["stone"], draw: range(0) },
    { id: "snowy-range", name: "Snowy range", group: "relief", size: 190, box: [-100, -92, 100, 16], main: ["stone"], draw: range(0.42) },
    { id: "volcano", name: "Volcano", group: "relief", size: 190, box: [-62, -118, 62, 12], main: ["stone"], draw: volcano },
    { id: "mesa", name: "Mesa", group: "relief", size: 160, box: [-58, -58, 62, 10], main: ["earth"], draw: mesa },
    { id: "spires", name: "Stone needles", group: "relief", size: 130, box: [-38, -94, 38, 8], main: ["stone"], draw: spire },
    { id: "hill", name: "Hill", group: "relief", size: 120, box: [-52, -38, 56, 10], main: ["leaf"], draw: hill },
    { id: "hills", name: "Hills", group: "relief", size: 130, box: [-72, -40, 72, 10], main: ["leaf"], draw: hills("leaf") },
    { id: "bare-hills", name: "Bare hills", group: "relief", size: 130, box: [-72, -40, 72, 10], main: ["earth"], draw: hills("earth") },
    { id: "dunes", name: "Dunes", group: "relief", size: 130, box: [-64, -34, 70, 8], main: ["sand"], draw: dunes },
    { id: "cliff", name: "Cliff", group: "relief", size: 140, box: [-62, -40, 64, 10], main: ["stone"], draw: cliff },
    { id: "rocks", name: "Rocks", group: "relief", size: 70, box: [-48, -46, 52, 10], main: ["stone"], draw: rocks },
    { id: "cave", name: "Cave", group: "relief", size: 110, box: [-56, -66, 60, 10], main: ["stone"], draw: cave },
    { id: "crater", name: "Crater", group: "relief", size: 130, box: [-52, -40, 52, 10], main: ["earth"], lying: true, draw: crater },
    { id: "crystals", name: "Crystals", group: "relief", size: 80, box: [-42, -78, 46, 10], main: ["glass"], draw: crystals },
];
