/// Where people live: from one house to the capital of a kingdom.

import { lerp, smooth, type P, type Pen, type Stuff } from "../pen";
import { boat, dome, gate, house, tower, wall } from "./buildings";
import type { Stamp } from "./stamp";

type Roofs = ("roof" | "roofDark" | "thatch")[];

/** Houses without order, the far ones first. `free` says where they fit. */
function houses(p: Pen, count: number, free: (x: number, y: number) => boolean, [w0, w1]: P, reach: P, roofs: Roofs) {
    const { r } = p;
    const places: P[] = [];
    for (let tries = 0; places.length < count && tries < 400; tries++) {
        const at: P = [r.in(-reach[0], reach[0]), r.in(-reach[1], 0)];
        if (free(...at) && places.every(([x, y]) => Math.abs(x - at[0]) > w0 * 0.78 || Math.abs(y - at[1]) > w0 * 0.42)) places.push(at);
    }
    places
        .sort((a, b) => a[1] - b[1])
        .forEach(([x, y]) => {
            const w = r.in(w0, w1);
            house(p, x, y, r.chance(0.5) ? w : -w, w * r.in(0.82, 0.98), r.pick(roofs));
        });
}

const oneHouse = (p: Pen) => {
    p.ground(8, 0, 46, 8, 0.3);
    house(p, 0, 0, 66, 58);
    p.fill(p.box(11, -66, 7, 15), "stone", { line: 0.9 });
    for (let i = 0; i < 3 && p.sees(3); i++) p.line(p.oval(17 + i * 4, -72 - i * 7, 3 + i, 2.4 + i, 0.5, 4.2), 0.6, { a: 0.55 });
};

const cottage = (p: Pen) => {
    p.ground(6, 0, 44, 7, 0.3);
    house(p, -2, -2, -56, 46, "thatch");
    for (let i = 0; i < 6 && p.sees(4); i++) {
        const x = -40 + i * 7;
        p.line([[x, 7], [x + p.r.off(0.6), -1]], 1, { even: true });
    }
    p.line([[-42, 3], [-2, 3]], 0.7);
};

const hamlet = (p: Pen) => {
    const { r } = p;
    p.ground(4, -5, 46, 11, 0.24);
    house(p, r.in(-28, -22), -13, r.chance(0.5) ? 25 : -25, 22, "thatch");
    house(p, r.in(18, 26), -11, r.chance(0.5) ? 26 : -26, 23, r.pick<Roofs[number]>(["roof", "thatch"]));
    house(p, r.in(-8, 2), 0, r.chance(0.5) ? 30 : -30, 26, "roof");
};

const village = (p: Pen) => {
    const { r } = p;
    p.ground(4, -10, 60, 18, 0.24);
    const chapel = r.in(-8, 10);
    houses(p, 5, (x, y) => y < -15 && Math.abs(x - chapel) > 13, [20, 24], [46, 30], ["roof", "thatch", "roof"]);
    // The church.
    tower(p, { x: chapel - 9, y: -11, w: 10, h: 26, roof: "roofDark", windows: 1 });
    house(p, chapel + 5, -10, 26, 22, "roofDark");
    houses(p, 5, (x, y) => y > -9 && Math.abs(x) > 8, [21, 25], [48, 8], ["roof", "thatch", "roof"]);
};

const town = (p: Pen) => {
    const { r } = p;
    const roofs: Roofs = ["roof", "roof", "roofDark", "thatch"];
    p.ground(4, -14, 74, 24, 0.24);
    houses(p, 11, (x, y) => y < -18 && Math.hypot(x / 62, (y + 18) / 30) < 1, [18, 22], [60, 46], roofs);
    tower(p, { x: r.in(-30, -20), y: -20, w: 12, h: 38, roof: "roofDark" });
    house(p, 12, -17, 36, 34, "roofDark");
    tower(p, { x: -6, y: -15, w: 11, h: 46, roof: "roofDark", flag: true });
    houses(p, 11, (x, y) => y > -14 && Math.hypot(x / 64, y / 18) < 1, [18, 23], [62, 14], roofs);
};

/** A ring of wall: the part behind, what is inside, and the part in front. */
function walled(p: Pen, rx: number, ry: number, h: number, inside: () => void, stuff: Stuff = "wall") {
    const at = (a: number): P => [Math.cos(a * Math.PI) * rx, -ry + Math.sin(a * Math.PI) * ry];
    const back = [1.02, 1.26, 1.5, 1.74, 1.98].map(at);
    for (let i = 0; i < back.length - 1; i++) wall(p, ...back[i], ...back[i + 1], h * 0.85, stuff);
    for (const b of back.slice(1, -1)) tower(p, { x: b[0], y: b[1] + 1, w: h * 0.72, h: h * 1.25, cap: "wall", stuff, windows: 0 });
    inside();
    const left: P[] = [...[0.98, 0.8, 0.62].map(at), [0, 0]];
    const right = left.map(([x, y]): P => [-x, y]);
    for (let i = 0; i < left.length - 1; i++) {
        wall(p, ...left[i], ...left[i + 1], h, stuff);
        wall(p, ...right[i + 1], ...right[i], h, stuff);
    }
    for (const b of [...left.slice(0, -1), ...right.slice(0, -1)]) tower(p, { x: b[0], y: b[1] + 2, w: h * 0.82, h: h * 1.45, stuff, windows: 1 });
    gate(p, 0, 2, h * 1.3, h * 1.35, stuff);
}

const city = (p: Pen) => {
    const { r } = p;
    p.ground(5, -16, 90, 32, 0.28);
    walled(p, 72, 27, 14, () => {
        houses(p, 13, (x, y) => y < -22 && Math.hypot(x / 60, (y + 27) / 20) < 1, [17, 21], [60, 46], ["roof", "roof", "roofDark"]);
        tower(p, { x: -16, y: -30, w: 12, h: 42, roof: "roofDark", flag: true });
        tower(p, { x: 17, y: -29, w: 11, h: 34, roof: "roofDark" });
        house(p, 2, -24, 42, 38, "roofDark");
        houses(p, 12, (x, y) => y > -22 && y < -13 && Math.hypot(x / 62, (y + 27) / 22) < 1, [17, 21], [60, 24], ["roof", "roof", "roofDark", "thatch"]);
        if (r.chance(0.5)) tower(p, { x: r.in(30, 42), y: -18, w: 10, h: 30 });
    });
};

const capital = (p: Pen) => {
    p.ground(6, -22, 118, 42, 0.3);
    walled(p, 94, 36, 15, () => {
        houses(p, 18, (x, y) => y < -44 && Math.hypot(x / 80, (y + 36) / 28) < 1 && Math.abs(x) > 20, [16, 20], [80, 64], ["roof", "roof", "roofDark"]);
        // The palace, on its own rise.
        const rise = smooth([[-40, -34], [-34, -44], [-16, -50], [16, -50], [34, -44], [40, -34]], false, 5);
        p.fill(rise, "earth", { line: 0.9 });
        p.shade(rise, [[10, -54], [14, -30], [44, -30], [44, -54]], { k: 0.26, gap: 3.2 });
        tower(p, { x: -27, y: -42, w: 13, h: 44, roof: "roofDark" });
        tower(p, { x: 27, y: -42, w: 13, h: 44, roof: "roofDark" });
        tower(p, { x: -10, y: -47, w: 13, h: 66, roof: "roofDark", flag: true });
        tower(p, { x: 11, y: -47, w: 12, h: 56, roof: "roofDark" });
        house(p, 0, -39, 46, 34, "roofDark");
        wall(p, -32, -37, 32, -37, 10);
        houses(p, 22, (x, y) => y > -34 && y < -14 && Math.hypot(x / 84, (y + 36) / 30) < 1, [16, 20], [82, 34], ["roof", "roof", "roofDark", "thatch"]);
        tower(p, { x: -52, y: -26, w: 10, h: 32, roof: "roofDark" });
        tower(p, { x: 54, y: -24, w: 10, h: 30, roof: "roofDark" });
    });
};

const castle = (p: Pen) => {
    p.ground(8, -4, 70, 15, 0.3);
    tower(p, { x: -26, y: -24, w: 16, h: 52, roof: "roofDark" });
    tower(p, { x: 28, y: -24, w: 15, h: 46, roof: "roofDark" });
    tower(p, { x: 2, y: -20, w: 26, h: p.r.in(56, 64), cap: "wall", flag: true, windows: 3 });
    wall(p, -46, -20, -8, -18, 20);
    wall(p, 8, -18, 46, -20, 20);
    tower(p, { x: -48, y: -10, w: 17, h: 42, roof: "roofDark" });
    tower(p, { x: 48, y: -10, w: 17, h: 42, roof: "roofDark" });
    wall(p, -46, -8, 0, 2, 22);
    wall(p, 0, 2, 46, -8, 22);
    gate(p, 0, 4, 26, 30, "wall", "roofDark");
};

const fort = (p: Pen) => {
    p.ground(6, -4, 56, 12, 0.28);
    const pale = (x0: number, y0: number, x1: number, y1: number, h: number) => {
        const n = Math.round(Math.abs(x1 - x0) / 5);
        const w = (x1 - x0) / n;
        for (let i = 0; i < n; i++) {
            const x = lerp(x0, x1, i / n);
            const y = lerp(y0, y1, i / n);
            p.fill([[x, y], [x, y - h + 3], [x + w / 2, y - h - 1], [x + w, y - h + 3], [x + w, y]], "wood", { line: 0.7 });
            if (y1 < y0 && !p.look.hatch) p.shade(p.box(x, y - h, w, h), p.box(x, y - h, w, h), { k: 0.2 });
        }
    };
    pale(-40, -18, 0, -27, 15);
    pale(0, -27, 40, -18, 15);
    house(p, -10, -15, 28, 24, "thatch", "wood");
    house(p, 16, -12, -24, 20, "thatch", "wood");
    pale(-40, -16, -7, 0, 16);
    pale(7, 0, 40, -16, 16);
    for (const x of [-9, 9]) {
        p.fill(p.box(x - 4, -30, 8, 30), "wood", { line: 0.9 });
        p.fill([[x - 7, -30], [x, -39], [x + 7, -30]], "thatch", { line: 0.9 });
    }
    p.fill(p.box(-5, -15, 10, 15), "dark", { line: 0.8 });
};

const watchtower = (p: Pen) => {
    p.ground(6, 0, 24, 5, 0.3);
    tower(p, { x: 0, y: 0, w: 26, h: p.r.in(66, 76), cap: "wall", stuff: "stone", flag: true, windows: 3 });
};

const tents = (p: Pen) => {
    p.ground(4, -4, 46, 10, 0.26);
    const tent = (x: number, y: number, w: number, h: number, cloth: Stuff) => {
        const apex: P = [x - w * 0.1, y - h];
        const side: P[] = [[x + w * 0.12, y + 1], apex, [x + w / 2, y - h * 0.16]];
        p.fill(side, cloth, { line: 1 });
        p.shade(side, side, { k: 0.26, angle: 1.2, gap: 2.8 });
        p.fill([[x - w / 2, y], apex, [x + w * 0.12, y + 1]], cloth, { line: 1 });
        p.fill([[x - w * 0.24, y], [apex[0] - w * 0.02, y - h * 0.62], [x - w * 0.06, y + 0.5]], "dark", { line: 0.6 });
        for (const d of [-2, 2]) p.line([apex, [apex[0] + d, apex[1] - 4]], 0.8);
    };
    tent(-25, -13, 32, 26, "sail");
    tent(24, -12, 34, 27, "cloth");
    tent(p.r.off(3), 1, 40, 32, "sail");
    if (p.sees(3)) {
        p.line([[-32, 4], [-24, 1]], 1.4, { even: true });
        p.line([[-32, 1], [-24, 4]], 1.4, { even: true });
        p.fill(smooth([[-31, 1], [-30, -5], [-27.5, -10], [-25.5, -4], [-25, 1]], true, 4), "fire", { line: 0.6 });
    }
};

const huts = (p: Pen) => {
    const { r } = p;
    p.ground(4, -4, 46, 10, 0.26);
    const hut = (x: number, y: number, w: number) => {
        const h = w * 0.3;
        const body = p.box(x - w * 0.36, y - h, w * 0.72, h);
        p.fill(body, "earth", { line: 0.9 });
        p.shade(body, p.box(x + w * 0.1, y - h, w, h), { k: 0.28, angle: 1.5, gap: 2.8 });
        p.fill(p.box(x - w * 0.08, y - h * 0.82, w * 0.16, h * 0.82), "dark", { line: false });
        const cap: P[] = [[x - w * 0.54, y - h * 0.8], ...smooth([[x - w * 0.26, y - h * 1.7], [x, y - h * 2.7], [x + w * 0.26, y - h * 1.7]], false, 4), [x + w * 0.54, y - h * 0.8], ...p.oval(x, y - h * 0.8, w * 0.54, h * 0.22, 0, Math.PI)];
        p.fill(cap, "thatch", { line: 1 });
        p.shade(cap, [[x, y - h * 2.8], [x + w * 0.1, y], [x + w, y], [x + w, y - h * 2.8]], { k: 0.22, angle: 1.2, gap: 2.8 });
        for (let i = -2; i <= 2 && p.sees(w * 0.1); i++) p.line([[x + i * w * 0.05, y - h * 2.2], [x + i * w * 0.14, y - h * 1.4], [x + i * w * 0.2, y - h * 0.8]], 0.45, { a: 0.5 });
    };
    hut(r.in(-28, -22), -14, 30);
    hut(r.in(20, 28), -12, 32);
    hut(r.off(4), 0, 38);
};

const desertCity = (p: Pen) => {
    const { r } = p;
    p.ground(4, -10, 74, 22, 0.26);
    const block = (x: number, y: number, w: number, h: number) => {
        const shape = p.box(x - w / 2, y - h, w, h);
        p.fill(shape, "sand", { line: 0.9 });
        p.shade(shape, p.box(x + w * 0.16, y - h, w, h), { k: 0.24, angle: 1.5, gap: 2.8 });
        p.line([[x - w / 2, y - h + 2.4], [x + w / 2, y - h + 2.4]], 0.5, { a: 0.6 });
        if (p.sees(3)) for (const k of [-0.26, 0.02]) p.fill(p.box(x + k * w, y - h * 0.62, 2.6, 4.2), "dark", { line: false });
    };
    for (const [x, y, w, h] of [[-50, -22, 18, 18], [48, -22, 20, 20], [-30, -27, 20, 26], [30, -27, 20, 24], [-12, -30, 18, 22]] as const) block(x, y, w, h + r.off(3));
    for (const x of [-21, 23]) tower(p, { x, y: -24, w: 8, h: r.in(46, 54), cap: "dome", stuff: "sand", roof: "gold" });
    block(1, -17, 38, 22);
    dome(p, 1, -39, 30, 25, "gold");
    for (let i = 0; i < 8; i++) block(lerp(-54, 54, i / 7) + r.off(3), r.in(-9, 0), r.in(16, 20), r.in(12, 19));
};

const harbour = (p: Pen) => {
    p.ground(-4, -12, 52, 14, 0.22);
    house(p, -34, -17, 24, 21, "roofDark");
    house(p, -9, -19, 26, 24, "roof");
    tower(p, { x: 12, y: -18, w: 9, h: 30, roof: "roofDark", windows: 1 });
    house(p, 30, -16, -26, 22, "roof");
    for (let i = 0; i <= 5; i++) p.line([[-53 + i * 21.2, -10], [-53 + i * 21.2, -3]], 1.4, { even: true });
    p.fill(p.box(-54, -13, 108, 4), "wood", { line: 0.9 });
    for (let i = 1; i < 14 && p.sees(3); i++) p.line([[-54 + i * 7.7, -13], [-54 + i * 7.7, -9]], 0.4, { a: 0.6 });
    p.fill([[-9, -9], [3, -9], [7, 8], [-13, 8]], "wood", { line: 0.9 });
    for (let i = 1; i < 5 && p.sees(3); i++) p.line([[-9 - i * 0.8, -9 + i * 3.4], [3 + i * 0.8, -9 + i * 3.4]], 0.4, { a: 0.6 });
    boat(p, 30, 8, 22);
    boat(p, -34, 10, 18);
    for (let i = 0; i < 4; i++) {
        const x = p.r.in(-50, 40);
        const y = 13 + p.r.off(2);
        p.line([[x, y], [x + 5, y - 1], [x + 10, y]], 0.5, { a: 0.5 });
    }
};

const stilts = (p: Pen) => {
    p.ground(2, -6, 46, 10, 0.2);
    const stilt = (x: number, y: number, w: number) => {
        const W = Math.abs(w);
        for (const k of [-0.4, -0.1, 0.2, 0.42]) p.line([[x + W * k, y - 4], [x + W * k, y + 7]], 1.1, { even: true });
        p.fill(p.box(x - W * 0.58, y - 5, W * 1.16, 3), "wood", { line: 0.8 });
        house(p, x, y - 5, w, W * 0.84, "thatch", "wood");
    };
    stilt(-26, -12, 25);
    stilt(25, -10, -26);
    stilt(0, 0, 30);
    boat(p, 40, 11, 14);
};

const treeCity = (p: Pen) => {
    const { r } = p;
    p.ground(5, 0, 54, 10, 0.3);
    const tree = (x: number, y: number, h: number, w: number) => {
        const trunk = [...smooth([[x - w * 0.2, y], [x - w * 0.09, y - h * 0.3], [x - w * 0.1, y - h * 0.7]], false, 4), ...smooth([[x + w * 0.1, y - h * 0.7], [x + w * 0.09, y - h * 0.3], [x + w * 0.2, y]], false, 4)];
        p.fill(trunk, "trunk", { line: 0.9 });
        const crown = p.blob(x, y - h * 0.82, w * 0.56, h * 0.25, 9, 0.16);
        p.fill(crown, "leaf", { line: false });
        p.shade(crown, p.oval(x + w * 0.22, y - h * 0.74, w * 0.42, h * 0.2), { k: 0.28, gap: 3 });
        p.shine(crown, p.oval(x - w * 0.2, y - h * 0.92, w * 0.2, h * 0.07), 0.22);
        p.line(crown, 1, { closed: true, even: true });
        const py = y - h * 0.42;
        p.fill(p.oval(x, py, w * 0.3, w * 0.07), "wood", { line: 0.8 });
        p.fill(p.box(x - w * 0.16, py - w * 0.24, w * 0.32, w * 0.23), "wall", { line: 0.8 });
        p.fill([[x - w * 0.26, py - w * 0.22], ...smooth([[x - w * 0.12, py - w * 0.36], [x, py - w * 0.62], [x + w * 0.12, py - w * 0.36]], false, 4), [x + w * 0.26, py - w * 0.22]], "roofDark", { line: 0.9 });
        p.fill(p.box(x - w * 0.04, py - w * 0.18, w * 0.08, w * 0.16), "dark", { line: false });
    };
    tree(-28, -9, r.in(62, 70), 44);
    tree(30, -8, r.in(58, 66), 42);
    const span = smooth([[-28, -36], [0, -29], [30, -34]], false, 8);
    p.line(span, 1.4, { even: true });
    p.line(span.map(([x, y]): P => [x, y - 5]), 0.7, { even: true });
    tree(0, 1, r.in(74, 82), 48);
};

const mountainHall = (p: Pen) => {
    const { r } = p;
    p.ground(8, 1, 58, 9, 0.26);
    const side = (s: 1 | -1): P[] => p.jag([s * 56, 2], [s * 30, -66], 0.07, 3);
    const rock = [...side(-1), ...p.jag([-30, -66], [0, -86 + r.off(4)], 0.12, 2), ...p.jag([0, -86], [30, -66], 0.12, 2), ...side(1).reverse()];
    p.fill(rock, "stone", { to: p.look.id === "paint" ? "#8f8b68" : undefined, line: false });
    p.shade(rock, [[8, -90], [26, 4], [60, 4], [60, -90]], { k: 0.34, angle: 1.1, gap: 4, fade: 0.5 });
    for (let i = 0; i < 6 && p.sees(4); i++) {
        const x = (i % 2 ? 1 : -1) * r.in(24, 42);
        p.line(p.jag([x * 0.8, -60 + i * 8], [x, -44 + i * 8], 0.14, 2), 0.6, { a: 0.6 });
    }
    p.line(rock, 1.1);
    p.fill([[-24, 2], [-20, -50], [20, -50], [24, 2]], "wallDark", { line: 1 });
    p.fill([[-28, -50], [0, -64], [28, -50]], "wallDark", { line: 1 });
    p.fill([[-12, 2], [-11, -32], [0, -42], [11, -32], [12, 2]], "dark", { line: 1 });
    for (const x of [-17.5, 17.5]) {
        p.fill(p.box(x - 3, -44, 6, 45), "wall", { line: 0.8 });
        p.fill(p.box(x - 4.4, -47, 8.8, 4), "wall", { line: 0.8 });
    }
    p.fill([[0, -60], [3, -56], [0, -52], [-3, -56]], "gold", { line: 0.7 });
    for (const x of [-30, 30]) p.fill(smooth([[x - 2.6, -8], [x - 1.4, -14], [x + 0.4, -18], [x + 2, -13], [x + 2.6, -8]], true, 4), "fire", { line: 0.6 });
};

const floatingCity = (p: Pen) => {
    const { r } = p;
    const under = [...p.jag([-46, -40], [-18, -14], 0.12, 3), ...p.jag([-18, -14], [2, 8], 0.16, 2), ...p.jag([2, 8], [22, -16], 0.16, 2), ...p.jag([22, -16], [48, -40], 0.12, 3)];
    p.ground(6, 20, 34, 6, 0.24);
    p.fill(under, "stone", { line: false });
    p.shade(under, [[4, -44], [2, 10], [52, 10], [52, -44]], { k: 0.34, angle: 1.1, gap: 3.6 });
    p.line(under, 1.1);
    for (let i = 0; i < 5 && p.sees(3); i++) p.line(p.jag([-30 + i * 14, -36], [-18 + i * 9, -16], 0.14, 2), 0.55, { a: 0.6 });
    p.fill(p.oval(1, -41, 48, 8).map(([x, y]): P => [x, y + r.off(0.8)]), "leaf", { line: 1 });
    tower(p, { x: -20, y: -43, w: 11, h: 28, roof: "roofDark" });
    tower(p, { x: 3, y: -44, w: 14, h: 46, roof: "roofDark", flag: true });
    tower(p, { x: 24, y: -42, w: 11, h: 32, roof: "roofDark" });
    p.at(0, -36, 1, () => houses(p, 6, (x) => Math.abs(x) < 38, [14, 17], [38, 4], ["roof"]));
};

const easternPalace = (p: Pen) => {
    p.ground(6, 0, 52, 9, 0.28);
    const tier = (y: number, w: number, h: number) => {
        const body = p.box(-w * 0.36, y - h, w * 0.72, h);
        p.fill(body, "wall", { line: 0.9 });
        p.shade(body, p.box(w * 0.14, y - h, w, h), { k: 0.26, angle: 1.5, gap: 2.8 });
        for (const k of [-0.22, 0, 0.22]) p.fill(p.box(k * w - 2, y - h * 0.7, 4, h * 0.7), "dark", { line: false, a: 0.85 });
        const wing = smooth([[-w * 0.62, y - h * 0.98], [-w * 0.42, y - h * 1.12], [-w * 0.24, y - h * 1.7]], false, 5);
        p.fill([...wing, ...[...wing].reverse().map(([x, b]): P => [-x, b]), [w * 0.36, y - h * 0.94], [-w * 0.36, y - h * 0.94]], "roofDark", { line: 1 });
        if (p.sees(4)) for (const k of [-0.2, -0.07, 0.07, 0.2]) p.line([[k * w, y - h * 1.66], [k * w * 1.4, y - h * 1.2], [k * w * 1.7, y - h * 0.98]], 0.45, { a: 0.5 });
    };
    p.fill([[-46, 1], [-42, -8], [42, -8], [46, 1]], "stone", { line: 1 });
    tier(-8, 74, 18);
    tier(-35, 56, 16);
    tier(-59, 40, 14);
    p.line([[0, -82], [0, -92]], 1.2);
};

export const TOWNS: Stamp[] = [
    { id: "capital", name: "Capital", group: "towns", size: 190, box: [-112, -134, 116, 18], main: ["roof", "roofDark"], draw: capital },
    { id: "city", name: "City", group: "towns", size: 150, box: [-90, -100, 94, 18], main: ["roof", "roofDark"], draw: city },
    { id: "town", name: "Town", group: "towns", size: 120, box: [-78, -84, 80, 12], main: ["roof", "roofDark"], draw: town },
    { id: "village", name: "Village", group: "towns", size: 100, box: [-64, -60, 66, 10], main: ["roof"], draw: village },
    { id: "hamlet", name: "Hamlet", group: "towns", size: 75, box: [-48, -42, 50, 8], main: ["roof", "thatch"], draw: hamlet },
    { id: "house", name: "House", group: "towns", size: 50, box: [-40, -92, 56, 10], main: ["roof"], draw: oneHouse },
    { id: "cottage", name: "Cottage", group: "towns", size: 48, box: [-46, -54, 52, 12], main: ["thatch"], draw: cottage },
    { id: "castle", name: "Castle", group: "towns", size: 130, box: [-62, -112, 78, 14], main: ["roofDark"], draw: castle },
    { id: "fort", name: "Palisade", group: "towns", size: 100, box: [-46, -52, 62, 10], main: ["wood"], draw: fort },
    { id: "watchtower", name: "Watchtower", group: "towns", size: 60, box: [-22, -112, 36, 8], main: ["stone"], draw: watchtower },
    { id: "harbour", name: "Harbour", group: "towns", size: 120, box: [-60, -62, 60, 18], main: ["roof"], draw: harbour },
    { id: "stilts", name: "Stilt houses", group: "towns", size: 95, box: [-46, -40, 54, 18], main: ["thatch"], draw: stilts },
    { id: "desert-city", name: "Desert city", group: "towns", size: 130, box: [-68, -90, 72, 12], main: ["sand"], draw: desertCity },
    { id: "eastern-palace", name: "Eastern palace", group: "towns", size: 100, box: [-52, -98, 60, 10], main: ["roofDark"], draw: easternPalace },
    { id: "tents", name: "Camp", group: "towns", size: 85, box: [-48, -46, 50, 12], main: ["cloth"], draw: tents },
    { id: "huts", name: "Huts", group: "towns", size: 85, box: [-48, -46, 50, 10], main: ["thatch"], draw: huts },
    { id: "tree-city", name: "Tree city", group: "towns", size: 120, box: [-56, -96, 60, 12], main: ["leaf"], draw: treeCity },
    { id: "mountain-hall", name: "Mountain hall", group: "towns", size: 130, box: [-62, -98, 68, 12], main: ["stone"], draw: mountainHall },
    { id: "floating-city", name: "Floating city", group: "towns", size: 130, box: [-54, -120, 56, 28], main: ["roof", "roofDark"], draw: floatingCity },
];
