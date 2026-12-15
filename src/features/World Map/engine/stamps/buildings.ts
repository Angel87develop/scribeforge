/// The pieces that towns, castles and landmarks are built with. All are seen
/// from the front and a little from above, with the light on the left.

import { lerp, smooth, type P, type Pen, type Stuff } from "../pen";

type Roof = "roof" | "roofDark" | "thatch";

/** A house with its gable towards us and the long side of the roof to the
 *  right, or the other way round when `w` is negative. `x` is its middle. */
export function house(p: Pen, x: number, y: number, w: number, h: number, roof: Roof = "roof", wall: Stuff = "wall") {
    const W = Math.abs(w);
    p.at(x, y, 1, () => {
        if (w < 0) p.c.scale(-1, 1);
        const l = -W / 2;
        const f = l + W * 0.42;
        const q = W / 2;
        const eave = -h * 0.5;
        const apex: P = [(l + f) / 2, -h];
        const back: P = [q - W * 0.13, -h * 0.98];
        const over = W * 0.05;
        const front: P[] = [[l, 0], [l, eave], apex, [f, eave], [f, 0]];
        const side: P[] = [[f, 0], [f, eave], [q, eave], [q, 0]];
        p.fill(side, wall, { line: 0.9 });
        p.shade(side, side, { k: 0.22, angle: 1.5, gap: 3 });
        p.fill(front, wall, { line: 0.9 });
        const tiles: P[] = [apex, back, [q + over, eave + h * 0.04], [f + over * 0.4, eave + h * 0.04]];
        p.fill(tiles, roof, { line: 1 });
        if (!p.look.hatch) p.shade(tiles, tiles, { k: 0.1 });
        if (p.sees(h / 5)) {
            for (const k of [0.33, 0.66]) {
                p.line([[lerp(apex[0], f, k) + over * 0.4, lerp(apex[1], eave, k)], [lerp(back[0], q, k), lerp(back[1], eave, k)]], 0.45, { a: 0.5 });
            }
        }
        // The edge of the roof over the gable.
        p.line([[l - over, eave + h * 0.06], apex, [f + over * 0.6, eave + h * 0.06]], 1.5, { even: true });
        if (p.sees(W * 0.1)) {
            const door = W * 0.1;
            p.fill([[apex[0] - door / 2, 0], [apex[0] - door / 2, -h * 0.26], [apex[0] + door / 2, -h * 0.26], [apex[0] + door / 2, 0]], "dark", { line: false });
            for (const k of [0.28, 0.7]) p.fill(p.box(lerp(f, q, k) - door * 0.35, -h * 0.34, door * 0.7, h * 0.13), "dark", { line: false, a: 0.85 });
        }
    });
}

type Cap = "cone" | "wall" | "dome" | "flat" | "broken";

interface Tower {
    x: number;
    y: number;
    w: number;
    h: number;
    cap?: Cap;
    stuff?: Stuff;
    roof?: Stuff;
    flag?: boolean;
    windows?: number;
}

/** Battlements between two points of the same height. */
function teeth(p: Pen, x0: number, x1: number, y: number, h: number, stuff: Stuff, dark = false) {
    const n = Math.max(3, Math.round(Math.abs(x1 - x0) / (h * 1.5)) | 1);
    const step = (x1 - x0) / n;
    const points: P[] = [[x0, y + h * 0.9], [x0, y]];
    for (let i = 0; i < n; i++) {
        const t = i % 2 ? y : y - h;
        points.push([x0 + i * step, t], [x0 + (i + 1) * step, t]);
    }
    points.push([x1, y], [x1, y + h * 0.9]);
    p.fill(points, stuff, { line: 0.9 });
    if (dark) p.shade(points, p.box(lerp(x0, x1, 0.62), y - h * 2, (x1 - x0) * 0.5, h * 4), { k: 0.3, angle: 1.5, gap: 2.6 });
}

export function tower(p: Pen, { x, y, w, h, cap = "cone", stuff = "wall", roof = "roof", flag = false, windows = 2 }: Tower) {
    const { r } = p;
    const half = w / 2;
    const wide = half * 1.22;
    const top = y - h;
    const body: P[] = [[x - half * 1.06, y], ...p.oval(x, y, half * 1.06, half * 0.22, Math.PI, 0), [x + half, top], [x - half, top]];
    p.fill(body, stuff, { line: 1 });
    p.shade(body, p.box(x + half * 0.22, top - 2, w, h + w), { k: 0.3, angle: 1.52, gap: 2.6 });
    p.shine(body, p.box(x - half * 0.8, top, half * 0.5, h), 0.22);
    if (p.sees(w * 0.14)) {
        for (let i = 0; i < windows; i++) {
            const wy = top + h * ((i + 0.6) / (windows + 0.4));
            const wx = x + (i % 2 ? 0.18 : -0.2) * w;
            p.fill([[wx - w * 0.06, wy + h * 0.06], [wx - w * 0.06, wy - h * 0.02], [wx, wy - h * 0.06], [wx + w * 0.06, wy - h * 0.02], [wx + w * 0.06, wy + h * 0.06]], "dark", { line: false });
        }
    }
    if (cap === "broken") {
        const edge = p.jag([x - half, top + 2], [x + half, top - h * 0.16], 0.28, 3);
        p.fill([...edge, [x + half, top + h * 0.1], [x - half, top + h * 0.1]], stuff, { line: false });
        p.line(edge, 1.1);
        return;
    }
    if (cap === "flat") {
        p.line([[x - half, top], [x + half, top]], 1);
        return;
    }
    if (cap === "dome") {
        dome(p, x, top, w * 1.12, w * 0.98, roof);
        return;
    }
    teeth(p, x - wide, x + wide, top, w * 0.17, stuff, true);
    if (cap === "wall") {
        if (flag) pennant(p, x, top - w * 0.12, w * 0.95);
        return;
    }
    const tip: P = [x, top - w * r.in(1.05, 1.25)];
    const cone: P[] = [[x - wide, top - w * 0.08], tip, [x + wide, top - w * 0.08], ...p.oval(x, top - w * 0.08, wide, w * 0.11, 0, Math.PI)];
    p.fill(cone, roof, { line: 1 });
    p.shade(cone, [tip, [x + wide * 0.25, top + w * 0.1], [x + wide * 1.1, top + w * 0.1]], { k: 0.32, angle: 1.2, gap: 2.6 });
    p.shine(cone, [tip, [x - wide * 0.85, top], [x - wide * 0.45, top + 2]], 0.2);
    if (flag) pennant(p, x, tip[1], w * 0.8);
}

/** A flag in the wind, on its pole. */
export function pennant(p: Pen, x: number, y: number, size: number) {
    p.line([[x, y + 1], [x, y - size]], 0.9);
    const cloth = smooth([[x, y - size], [x + size * 0.36, y - size * 1.05], [x + size * 0.82, y - size * 0.78]], false, 4);
    p.fill([...cloth, [x + size * 0.4, y - size * 0.66], [x, y - size * 0.56]], "cloth", { line: 0.7 });
}

/** A stretch of wall with battlements. */
export function wall(p: Pen, x0: number, y0: number, x1: number, y1: number, h: number, stuff: Stuff = "wall") {
    const shape: P[] = [[x0, y0], [x0, y0 - h], [x1, y1 - h], [x1, y1]];
    p.fill(shape, stuff, { line: 0.9 });
    if (x1 > x0 && y1 < y0) p.shade(shape, shape, { k: 0.26, angle: 1.5, gap: 3 });
    const len = Math.hypot(x1 - x0, y1 - y0);
    const n = Math.max(3, Math.round(len / (h * 0.62)));
    const at = (k: number): P => [lerp(x0, x1, k), lerp(y0, y1, k) - h];
    for (let i = 0; i < n && p.sees(h * 0.18); i++) {
        const a = at((i + 0.2) / n);
        const b = at((i + 0.75) / n);
        p.fill([a, [a[0], a[1] - h * 0.24], [b[0], b[1] - h * 0.24], b], stuff, { line: 0.7 });
    }
    if (p.sees(h * 0.2)) {
        const slope = (y1 - y0) / (x1 - x0 || 1);
        for (let i = 0; i < len / 11; i++) {
            const k = p.r.in(0.06, 0.9);
            const bx = lerp(x0, x1, k);
            const by = lerp(y0, y1, k) - h * p.r.in(0.2, 0.75);
            p.line([[bx, by], [bx + 3.4, by + slope * 3.4]], 0.4, { a: 0.5 });
        }
    }
}

/** A gate with its arch between two towers. */
export function gate(p: Pen, x: number, y: number, w: number, h: number, stuff: Stuff = "wall", roof: Stuff = "roof") {
    p.fill(p.box(x - w / 2, y - h, w, h), stuff, { line: 0.9 });
    teeth(p, x - w / 2, x + w / 2, y - h, h * 0.16, stuff);
    const a = w * 0.26;
    p.fill([[x - a, y], [x - a, y - h * 0.36], ...p.oval(x, y - h * 0.36, a, a * 1.1, Math.PI, Math.PI * 2), [x + a, y - h * 0.36], [x + a, y]], "dark", { line: 0.8 });
    for (const s of [-1, 1]) tower(p, { x: x + s * w * 0.62, y: y + 1, w: w * 0.4, h: h * 1.22, stuff, roof, windows: 1 });
}

export function dome(p: Pen, x: number, y: number, w: number, h: number, stuff: Stuff = "roofDark") {
    const shape: P[] = [[x - w / 2, y], ...smooth([[x - w * 0.52, y - h * 0.34], [x - w * 0.34, y - h * 0.78], [x, y - h], [x + w * 0.34, y - h * 0.78], [x + w * 0.52, y - h * 0.34]], false, 5), [x + w / 2, y]];
    p.fill(shape, stuff, { line: 1 });
    p.shade(shape, p.oval(x + w * 0.36, y - h * 0.25, w * 0.4, h * 0.6), { k: 0.28, gap: 2.8 });
    p.shine(shape, p.oval(x - w * 0.22, y - h * 0.58, w * 0.09, h * 0.2), 0.4);
    if (p.sees(w * 0.1)) for (const k of [-0.22, 0.04, 0.28]) p.line([[x + k * w * 0.4, y - h * 0.95], [x + k * w * 1.05, y - h * 0.5], [x + k * w * 1.1, y]], 0.4, { a: 0.4 });
    p.line([[x, y - h], [x, y - h * 1.22]], 0.9);
}

/** A small boat with its sail. */
export function boat(p: Pen, x: number, y: number, w: number) {
    p.line([[x, y - 2], [x, y - w * 0.95]], 1, { even: true });
    p.fill([...smooth([[x + 1, y - w * 0.92], [x + w * 0.4, y - w * 0.5], [x + w * 0.42, y - w * 0.22]], false, 4), [x + 1, y - w * 0.2]], "sail", { line: 0.8 });
    const hull = smooth([[x - w / 2, y - w * 0.16], [x - w * 0.3, y + w * 0.04], [x + w * 0.28, y + w * 0.04], [x + w / 2, y - w * 0.18]], false, 4);
    p.fill(hull, "wood", { line: 0.9 });
}
