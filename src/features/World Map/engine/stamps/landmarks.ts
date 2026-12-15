/// Temples, ruins, graves and the rest of the places with a story.

import { lerp, smooth, type P, type Pen, type Stuff } from "../pen";
import { house, tower, wall } from "./buildings";
import type { Stamp } from "./stamp";

function column(p: Pen, x: number, y: number, w: number, h: number, broken = false) {
    const top = y - h;
    const body = p.box(x - w / 2, top, w, h);
    p.fill(broken ? [[x - w / 2, y], ...p.jag([x - w / 2, top], [x + w / 2, top + w * 0.5], 0.24, 2), [x + w / 2, y]] : body, "wall", { line: 0.9 });
    p.shade(body, p.box(x + w * 0.1, top + (broken ? w * 0.4 : 0), w, h), { k: 0.26, angle: 1.5, gap: 2 });
    if (p.sees(w * 0.2)) p.line([[x - w * 0.12, y - 1], [x - w * 0.12, top + w * 0.5]], 0.4, { a: 0.5 });
    p.fill(p.box(x - w * 0.75, y - w * 0.4, w * 1.5, w * 0.4), "wall", { line: 0.7 });
    if (!broken) p.fill(p.box(x - w * 0.75, top - w * 0.3, w * 1.5, w * 0.4), "wall", { line: 0.7 });
}

const steps = (p: Pen, w: number, y: number, n = 3) => {
    for (let i = 0; i < n; i++) p.fill(p.box(-w / 2 - (n - i) * 2.4, y - (i + 1) * 3, w + (n - i) * 4.8, 3), "wall", { line: 0.8 });
};

const temple = (p: Pen) => {
    p.ground(7, 0, 52, 8, 0.28);
    steps(p, 76, 2);
    p.fill(p.box(-34, -42, 68, 35), "wallDark", { line: 0.8 });
    p.fill(p.box(-6, -32, 12, 25), "dark", { line: false });
    for (let i = 0; i < 6; i++) column(p, -32 + i * 12.8, -7, 5.4, 35);
    p.fill(p.box(-40, -49, 80, 6), "wall", { line: 0.9 });
    const roof: P[] = [[-42, -49], [0, -69], [42, -49]];
    p.fill(roof, "wall", { line: 1 });
    p.shade(roof, [[0, -69], [10, -49], [42, -49]], { k: 0.24, angle: 1.2, gap: 2.8 });
    p.line([[-31, -51], [0, -65], [31, -51]], 0.6, { a: 0.7 });
    p.fill(p.oval(0, -55.5, 3.4, 3.4), "gold", { line: 0.6 });
};

const church = (p: Pen) => {
    p.ground(8, 0, 44, 8, 0.28);
    house(p, 8, 0, 62, 46, "roofDark");
    tower(p, { x: -25, y: 1, w: 19, h: 54, roof: "roofDark", windows: 2 });
    p.line([[-25, -76], [-25, -89]], 1.2, { even: true });
    p.line([[-29, -84], [-21, -84]], 1.2, { even: true });
    if (p.sees(3)) p.fill(p.oval(-9, -28, 3.8, 3.8), "glass", { line: 0.7 });
};

const cathedral = (p: Pen) => {
    p.ground(8, 0, 58, 10, 0.3);
    house(p, 14, -6, 74, 62, "roofDark");
    for (const x of [-34, 8]) {
        tower(p, { x, y: 1, w: 18, h: 72, roof: "roofDark", windows: 3 });
        p.line([[x, -93], [x, -103]], 1, { even: true });
        p.line([[x - 3.4, -99], [x + 3.4, -99]], 1, { even: true });
    }
    p.fill([[-26, 2], [-26, -46], [-13, -62], [0, -46], [0, 2]], "wall", { line: 1 });
    p.fill(p.oval(-13, -40, 8, 8), "glass", { line: 0.9 });
    if (p.sees(3)) for (let i = 0; i < 6; i++) p.line([[-13, -40], [-13 + Math.cos(i * 1.047) * 8, -40 + Math.sin(i * 1.047) * 8]], 0.4, { a: 0.7 });
    p.fill([[-18, 2], [-18, -16], ...p.oval(-13, -16, 5, 6, Math.PI, Math.PI * 2), [-8, -16], [-8, 2]], "dark", { line: 0.8 });
};

const pyramid = (p: Pen) => {
    const one = (x: number, y: number, w: number, h: number) => {
        const tip: P = [x, y - h];
        const mid: P = [x + w * 0.16, y + w * 0.06];
        const lit: P[] = [[x - w / 2, y - w * 0.02], tip, mid];
        const dark: P[] = [mid, tip, [x + w / 2, y - w * 0.07]];
        p.fill(lit, "sand", { line: 1 });
        p.fill(dark, "sand", { line: 1 });
        p.shade(dark, dark, { k: 0.34, angle: 1.1, gap: 3.4 });
        for (let i = 1; i < 8 && p.sees(h / 9); i++) {
            const k = i / 8;
            const a: P = [lerp(tip[0], lit[0][0], k), lerp(tip[1], lit[0][1], k)];
            const b: P = [lerp(tip[0], mid[0], k), lerp(tip[1], mid[1], k)];
            const c: P = [lerp(tip[0], dark[2][0], k), lerp(tip[1], dark[2][1], k)];
            p.line([a, b], 0.45, { a: 0.5 });
            p.line([b, c], 0.45, { a: 0.6 });
        }
    };
    p.ground(14, 0, 60, 8, 0.26);
    one(34, -6, 46, 32);
    one(-10, 0, 82, 62);
};

const ziggurat = (p: Pen) => {
    p.ground(8, 0, 56, 8, 0.28);
    for (let i = 0; i < 4; i++) {
        const y = -i * 14;
        const w = 92 - i * 21;
        const shape: P[] = [[-w / 2, y], [-w / 2 + 3, y - 14], [w / 2 - 3, y - 14], [w / 2, y]];
        p.fill(shape, "earth", { line: 1 });
        p.shade(shape, p.box(w * 0.2, y - 15, w, 16), { k: 0.28, angle: 1.5, gap: 3 });
        p.line([[-w / 2 + 2, y - 10.5], [w / 2 - 2, y - 10.5]], 0.45, { a: 0.5 });
    }
    p.fill([[-9, 2], [-5, -56], [5, -56], [9, 2]], "wall", { line: 0.9 });
    for (let i = 1; i < 14 && p.sees(3); i++) p.line([[-9 + i * 0.28, 2 - i * 4.1], [9 - i * 0.28, 2 - i * 4.1]], 0.4, { a: 0.6 });
    p.fill(p.box(-9, -69, 18, 13), "earth", { line: 0.9 });
    p.fill(p.box(-3, -66, 6, 10), "dark", { line: false });
};

const standingStones = (p: Pen) => {
    const { r } = p;
    p.ground(3, -8, 50, 16, 0.2);
    const stone = (x: number, y: number, w: number, h: number) => {
        const shape: P[] = [[x - w / 2, y], ...p.jag([x - w * 0.42, y - h], [x + w * 0.42, y - h + r.off(2)], 0.16, 2), [x + w / 2, y]];
        p.fill(shape, "stone", { line: 1 });
        p.shade(shape, p.box(x + w * 0.08, y - h - 3, w, h + 4), { k: 0.32, angle: 1.4, gap: 2.4 });
    };
    const lintel = (x0: number, x1: number, y: number) => {
        p.fill([[x0, y], [x0 + 1, y - 5], [x1 - 1, y - 5.6], [x1, y - 0.6]], "stone", { line: 1 });
    };
    for (const [x, y, h] of [[-26, -22, 18], [-9, -25, 20], [9, -25, 20], [26, -22, 17]] as const) stone(x, y, 7, h);
    lintel(-13, 13, -44);
    stone(-38, -13, 8, 20);
    stone(38, -13, 8, 21);
    for (const [x, h] of [[-25, 25], [-11, 26], [13, 26], [27, 24]] as const) stone(x, r.in(-2, 1), 9, h);
    lintel(-30, -6, -24);
    lintel(8, 32, -24);
    p.fill(p.box(-6, -12, 13, 5), "stone", { line: 0.9 });
};

const ruins = (p: Pen) => {
    const { r } = p;
    p.ground(4, -5, 52, 13, 0.24);
    tower(p, { x: -26, y: -15, w: 19, h: r.in(34, 44), cap: "broken", stuff: "stone", windows: 1 });
    const brick = (x0: number, x1: number, y: number, h0: number, h1: number) => {
        const top = p.jag([x0, y - h0], [x1, y - h1], 0.18, 3);
        const shape: P[] = [[x0, y], ...top, [x1, y]];
        p.fill(shape, "stone", { line: 1 });
        p.shade(shape, p.box(x0, y - h1 * 0.5, x1 - x0, h1), { k: 0.18, angle: 1.5, gap: 3.4 });
        for (let i = 0; i < 7 && p.sees(3); i++) {
            const x = r.in(x0 + 2, x1 - 6);
            const by = y - r.in(2, Math.min(h0, h1) * 0.8);
            p.line([[x, by], [x + 4, by]], 0.45, { a: 0.6 });
        }
    };
    brick(-18, 12, -18, 22, 12);
    brick(14, 40, -14, 24, 7);
    p.fill([[20, -14], [20, -24], ...p.oval(25, -24, 5, 6, Math.PI, Math.PI * 2), [30, -24], [30, -14]], "dark", { line: 0.8, a: 0.8 });
    column(p, -6, -3, 6, 26, true);
    column(p, 12, -1, 6, 17, true);
    column(p, 30, 0, 6, 22, true);
    for (let i = 0; i < 6; i++) {
        const x = r.in(-42, 42);
        const y = r.in(-4, 5);
        p.fill([[x - 3, y], [x - 2.4, y - 3], [x + 1.6, y - 3.8], [x + 3, y]], "stone", { line: 0.7 });
    }
};

const brokenTower = (p: Pen) => {
    p.ground(6, 0, 30, 6, 0.28);
    tower(p, { x: 0, y: 0, w: 30, h: p.r.in(62, 74), cap: "broken", stuff: "stone", windows: 3 });
    for (const [x, y] of [[-24, 2], [23, 3], [30, -1], [17, 5]]) p.fill([[x - 4, y], [x - 3, y - 4], [x + 2, y - 5], [x + 4, y]], "stone", { line: 0.8 });
};

const darkTower = (p: Pen) => {
    const { r } = p;
    p.ground(8, 0, 40, 8, 0.34);
    for (const s of [-1, 1]) p.fill([[s * 10, 0], [s * 15, -24], [s * 26, -38 + r.off(3)], [s * 23, -18], [s * 27, 1]], "stoneDark", { line: 1 });
    const side = (s: 1 | -1): P[] => [[s * 19, 1], [s * 13, -34], [s * 10.5, -78], [s * 16, -92], [s * 15, -108], [s * 9, -96]];
    const body = [...side(-1), [-4, -101], [0, -94], [4, -101], ...side(1).reverse()] as P[];
    p.fill(body, "stoneDark", { to: p.look.id === "paint" ? "#4a4150" : undefined, line: 1.1 });
    p.shade(body, [[3, -112], [4, 3], [30, 3], [24, -112]], { k: 0.36, angle: 1.5, gap: 2.6 });
    p.fill(p.oval(0, -82, 5, 3.4), "fire", { line: 0.9 });
    p.fill(p.oval(0, -82, 1.3, 3.2), "dark", { line: false });
    for (const [x, y] of [[-5, -56], [4, -44], [-4, -30]]) p.fill([[x - 1.4, y + 3], [x, y - 4], [x + 1.4, y + 3]], "lava", { line: 0.5 });
    p.fill([[-6, 2], [-5, -13], [0, -20], [5, -13], [6, 2]], "dark", { line: 0.9 });
};

const magicTower = (p: Pen) => {
    p.ground(7, 0, 30, 6, 0.28);
    const body: P[] = [[-13, 1], [-8, -30], [-8, -62], [-14, -72], [14, -72], [8, -62], [8, -30], [13, 1]];
    p.fill(body, "wall", { line: 1 });
    p.shade(body, [[2, -74], [3, 3], [20, 3], [18, -74]], { k: 0.28, angle: 1.5, gap: 2.6 });
    tower(p, { x: 0, y: -71, w: 25, h: 17, roof: "roofDark", windows: 2 });
    p.at(13, -38, 1, () => {
        p.fill(p.box(-6, -14, 12, 14), "wall", { line: 0.9 });
        p.fill([[-8, -13], [0, -27], [8, -13]], "roofDark", { line: 0.9 });
        p.fill([[-6, 0], [0, 8], [6, 0]], "wallDark", { line: 0.8 });
        p.fill(p.box(-1.6, -10, 3.2, 6), "gold", { line: 0.5 });
    });
    p.fill([[-5, 1], [-5, -10], [0, -15], [5, -10], [5, 1]], "dark", { line: 0.8 });
    for (const [x, y, s] of [[-24, -92, 3], [26, -104, 4], [30, -78, 2.4]]) star(p, x, y, s);
};

function star(p: Pen, x: number, y: number, s: number) {
    const shape: P[] = [];
    for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 - Math.PI / 2;
        const d = i % 2 ? s * 0.34 : s;
        shape.push([x + Math.cos(a) * d, y + Math.sin(a) * d]);
    }
    p.fill(shape, "gold", { line: 0.6 });
}

const graves = (p: Pen) => {
    const { r } = p;
    p.ground(3, -6, 46, 13, 0.2);
    const stone = (x: number, y: number) => {
        const kind = r.int(0, 2);
        const w = r.in(9, 11);
        const h = r.in(13, 17);
        if (kind === 0) {
            p.fill(p.box(x - 1.6, y - h * 1.1, 3.2, h * 1.1), "stone", { line: 0.9 });
            p.fill(p.box(x - w / 2, y - h * 0.82, w, 3.2), "stone", { line: 0.9 });
            return;
        }
        const shape: P[] = kind === 1 ? [[x - w / 2, y], [x - w / 2, y - h * 0.6], ...p.oval(x, y - h * 0.6, w / 2, h * 0.4, Math.PI, Math.PI * 2), [x + w / 2, y - h * 0.6], [x + w / 2, y]] : [[x - w / 2, y], [x - w / 2, y - h], [x + w / 2, y - h + 1], [x + w / 2, y]];
        p.fill(shape, "stone", { line: 0.9 });
        p.shade(shape, p.box(x + w * 0.14, y - h, w, h), { k: 0.28, angle: 1.4, gap: 2.2 });
        if (p.sees(3)) for (const k of [0.62, 0.45]) p.line([[x - w * 0.26, y - h * k], [x + w * 0.22, y - h * k]], 0.4, { a: 0.6 });
    };
    for (const [x, y] of [[-28, -17], [-9, -19], [11, -18], [30, -16], [-36, -1], [-15, 1], [6, 0], [26, 2]]) stone(x + r.off(3), y + r.off(1.5));
};

const mausoleum = (p: Pen) => {
    p.ground(7, 0, 40, 7, 0.3);
    steps(p, 48, 2, 2);
    p.fill(p.box(-23, -32, 46, 28), "stone", { line: 1 });
    p.shade(p.box(-23, -32, 46, 28), p.box(9, -32, 20, 28), { k: 0.3, angle: 1.5, gap: 2.8 });
    const roof: P[] = [[-28, -32], [0, -50], [28, -32]];
    p.fill(roof, "stoneDark", { line: 1 });
    p.fill(p.box(-7, -24, 14, 20), "dark", { line: 0.8 });
    for (const x of [-15, 15]) column(p, x, -4, 5, 25);
    p.line([[0, -49], [0, -60]], 1.3, { even: true });
    p.line([[-4, -56], [4, -56]], 1.3, { even: true });
};

const skull = (p: Pen) => {
    p.ground(4, 1, 34, 7, 0.28);
    const shape = [...smooth([[-17, -12], [-27, -24], [-29, -42], [-18, -58], [2, -63], [21, -57], [30, -41], [27, -23], [17, -12]], false, 5), [15, 0], [-15, 0]] as P[];
    p.fill(shape, "bone", { line: 1.1 });
    p.shade(shape, p.oval(22, -22, 18, 32), { k: 0.24, gap: 3 });
    for (const s of [-1, 1]) p.fill(smooth([[s * 5, -30], [s * 9, -39], [s * 18, -37], [s * 20, -28], [s * 12, -23]], true, 4), "dark", { line: 0.8 });
    p.fill([[0, -25], [4, -16], [-4, -16]], "dark", { line: 0.6 });
    for (let i = -3; i <= 3; i++) p.line([[i * 4, -9], [i * 4, -0.5]], 0.7, { even: true });
    p.line([[-15, -9.5], [15, -9.5]], 0.8);
};

const obelisk = (p: Pen) => {
    p.ground(7, 0, 22, 5, 0.3);
    p.fill(p.box(-15, -5, 30, 6), "stone", { line: 0.9 });
    p.fill(p.box(-11, -10, 22, 5), "stone", { line: 0.9 });
    const body: P[] = [[-8, -10], [-5.5, -78], [0, -90], [5.5, -78], [8, -10]];
    p.fill(body, "stone", { line: 1 });
    p.shade(body, [[0, -90], [2, -10], [10, -10], [8, -90]], { k: 0.34, angle: 1.45, gap: 2.4 });
    p.fill([[-5.5, -78], [0, -90], [5.5, -78]], "gold", { line: 0.9 });
    if (p.sees(3)) for (let i = 0; i < 5; i++) p.line([[-3.4, -68 + i * 11], [-0.4, -66 + i * 11], [-3, -63 + i * 11]], 0.5, { a: 0.6 });
};

const statue = (p: Pen) => {
    p.ground(7, 0, 24, 6, 0.3);
    p.fill(p.box(-16, -8, 32, 9), "stone", { line: 1 });
    p.fill(p.box(-12, -19, 24, 11), "stone", { line: 1 });
    const body = smooth([[-9, -19], [-8, -42], [-11, -58], [-5, -64], [5, -64], [11, -58], [8, -42], [10, -19]], false, 4);
    p.fill(body, "stone", { line: 1 });
    p.fill(p.oval(0, -70, 5.4, 6.4), "stone", { line: 1 });
    p.line(smooth([[9, -59], [17, -55], [20, -62]], false, 4), 3.4, { even: true });
    p.line(smooth([[9, -59], [17, -55], [20, -62]], false, 4), 2, { even: true, color: p.color("stone") });
    p.line([[21, -20], [21, -90]], 1.5, { even: true });
    p.fill([[18.6, -88], [21, -97], [23.4, -88]], "stone", { line: 0.8 });
    p.shade(body, p.box(1, -66, 14, 48), { k: 0.3, angle: 1.4, gap: 2.6 });
    if (p.sees(3)) for (const x of [-4, -1, 3]) p.line([[x, -52], [x * 1.4, -36], [x * 1.5, -21]], 0.5, { a: 0.6 });
    p.fill(smooth([[-13, -54], [-18, -46], [-15, -34], [-9, -30], [-4, -38], [-6, -50]], true, 3), "stoneDark", { line: 0.9 });
};

const arena = (p: Pen) => {
    p.ground(6, -8, 58, 18, 0.28);
    const cy = -27;
    const out = p.oval(0, cy, 50, 17);
    const wallShape: P[] = [...p.oval(0, -10, 50, 17, 0, Math.PI), ...p.oval(0, cy, 50, 17, Math.PI, 0).reverse()];
    p.fill([[-50, cy], ...p.oval(0, -10, 50, 17, Math.PI, 0), [50, cy]], "wall", { line: 1 });
    p.shade(wallShape, [[18, -50], [18, 12], [54, 12], [54, -50]], { k: 0.28, angle: 1.5, gap: 3 });
    p.fill(out, "wallDark", { line: 1 });
    for (const k of [0.84, 0.7]) p.line(p.oval(0, cy + 1.5, 50 * k, 17 * k), 0.6, { closed: true, a: 0.7 });
    p.fill(p.oval(0, cy + 3, 27, 8.5), "sand", { line: 0.9 });
    if (p.sees(4)) {
        for (let i = 0; i < 11; i++) {
            const a = Math.PI * (0.06 + (i / 10) * 0.88);
            const x = Math.cos(a) * 50;
            const y = -10 + Math.sin(a) * 17;
            const w = 2.8 * Math.sin(a) + 0.5;
            p.fill([[x - w, y], [x - w, y - 8], ...p.oval(x, y - 8, w, 2.4, Math.PI, Math.PI * 2), [x + w, y - 8], [x + w, y]], "dark", { line: 0.5 });
        }
    }
};

const portal = (p: Pen) => {
    p.ground(6, 0, 38, 7, 0.3);
    p.fill([[-34, 2], [-29, -5], [29, -5], [34, 2]], "stone", { line: 1 });
    p.fill(p.oval(0, -35, 18, 27), "glass", { line: 0.8 });
    for (let i = 0; i < 3 && p.sees(4); i++) {
        const way: P[] = [];
        for (let j = 0; j < 16; j++) {
            const a = i * 2.1 + j * 0.32;
            way.push([Math.cos(a) * 15 * (1 - j / 18), -35 + Math.sin(a) * 23 * (1 - j / 18)]);
        }
        p.line(way, 1, { color: p.look.hatch ? p.look.line : "#ffffff", a: 0.75 });
    }
    const n = 13;
    for (let i = 0; i < n; i++) {
        const a0 = Math.PI * 0.66 + (i / n) * Math.PI * 1.68;
        const a1 = Math.PI * 0.66 + ((i + 1) / n) * Math.PI * 1.68;
        const at = (a: number, k: number): P => [Math.cos(a) * 18 * k, -35 + Math.sin(a) * 27 * (1 + (k - 1) * 0.7)];
        p.fill([at(a0, 1), at(a0, 1.42), at(a1, 1.42), at(a1, 1)], i === 6 ? "gold" : "stone", { line: 0.9 });
    }
};

const bones = (p: Pen) => {
    const { r } = p;
    p.ground(0, 0, 54, 8, 0.2);
    const spine = smooth([[-42, -3], [-20, -18], [6, -20], [30, -8], [46, 0]], false, 7);
    for (let i = 5; i < spine.length - 5; i += 3) {
        const [x, y] = spine[i];
        const k = Math.sin(((i - 3) / (spine.length - 6)) * Math.PI);
        for (const s of [-1, 1]) {
            const rib = smooth([[x, y], [x + s * 4, y + 4 * k], [x + s * 5 - 3, y + 9 + 14 * k]], false, 4);
            p.line(rib, 2.8, { even: true });
            p.line(rib, 1.5, { even: true, color: p.color("bone") });
        }
    }
    p.line(spine, 4.6, { even: true });
    p.line(spine, 3, { even: true, color: p.color("bone") });
    const head = smooth([[-40, -8], [-48, -16], [-60, -13], [-70, -5], [-68, 0], [-54, 1], [-42, 0]], true, 4);
    p.fill(head, "bone", { line: 1.1 });
    p.fill(p.oval(-52, -9, 3, 2.4), "dark", { line: 0.6 });
    p.line([[-69, -2.5], [-52, -3]], 0.7);
    for (const s of [0, 1]) p.line(smooth([[-44, -14 - s], [-38, -24 - s * 3], [-30 + s * 6, -27 + r.off(2)]], false, 4), 1.6);
};

const battlefield = (p: Pen) => {
    p.ground(0, 2, 32, 6, 0.2);
    const sword = (s: 1 | -1) => {
        p.c.save();
        p.c.translate(0, -26);
        p.c.rotate(s * 0.72);
        p.fill([[-2.2, 18], [-2.4, -30], [0, -38], [2.4, -30], [2.2, 18]], "snow", { line: 1 });
        p.line([[0, 14], [0, -32]], 0.5, { a: 0.6 });
        p.fill(p.box(-8.5, 17, 17, 3.4), "gold", { line: 0.9 });
        p.fill(p.box(-1.7, 20, 3.4, 10), "wood", { line: 0.8 });
        p.fill(p.oval(0, 32, 2.8, 2.8), "gold", { line: 0.8 });
        p.c.restore();
    };
    sword(-1);
    sword(1);
};

const wonder = (p: Pen) => {
    // Hot springs: pools and steam.
    const { r } = p;
    for (const [x, y, w] of [[-20, -11, 17], [18, -13, 19], [0, 0, 24]] as const) {
        p.fill(p.blob(x, y, w, w * 0.42, 8, 0.12), "stone", { line: 0.9 });
        p.fill(p.blob(x, y + 0.6, w * 0.78, w * 0.29, 8, 0.1), "water", { line: 0.8 });
        for (let i = -1; i <= 1; i++) {
            const bx = x + i * w * 0.36;
            const up = r.in(12, 18);
            p.line(smooth([[bx, y - 4], [bx + 3, y - up * 0.45], [bx - 2, y - up * 0.8], [bx + 2, y - up * 1.2]], false, 5), 0.9, { a: 0.5, color: p.look.hatch ? undefined : "#ffffff" });
        }
    }
};

const monastery = (p: Pen) => {
    p.ground(8, 0, 56, 9, 0.28);
    const rock: P[] = [...p.jag([-42, 2], [-30, -40], 0.1, 3), ...p.jag([-30, -40], [32, -42], 0.03, 2), ...p.jag([32, -42], [44, 2], 0.1, 3)];
    p.fill(rock, "stone", { to: p.look.id === "paint" ? "#8f8b68" : undefined, line: false });
    p.shade(rock, [[10, -46], [18, 4], [50, 4], [50, -46]], { k: 0.34, angle: 1.3, gap: 3.6, fade: 0.4 });
    for (let i = 0; i < 5 && p.sees(3); i++) p.line(p.jag([-30 + i * 14, -36], [-32 + i * 15, -14], 0.1, 2), 0.6, { a: 0.6 });
    p.line(rock, 1.1);
    wall(p, -29, -39, 31, -41, 8);
    house(p, -13, -44, 26, 22, "roof");
    house(p, 18, -44, -24, 21, "roof");
    tower(p, { x: 3, y: -43, w: 11, h: 36, roof: "roof" });
    p.line([[3, -91], [3, -98]], 1, { even: true });
    const path = smooth([[-34, 2], [-16, -6], [-26, -16], [-10, -24], [-18, -33], [-4, -40]], false, 5);
    p.line(path, 2.4, { even: true, color: p.look.hatch ? p.look.line : "#d8c9a4", a: p.look.hatch ? 0.5 : 0.9 });
};

const banner = (p: Pen) => {
    p.ground(3, 0, 12, 3, 0.26);
    p.line([[0, 1], [0, -78]], 2.2, { even: true });
    p.fill(p.oval(0, -80, 2.6, 2.6), "gold", { line: 0.7 });
    const cloth = [...smooth([[1, -75], [14, -78], [26, -73], [38, -76]], false, 4), ...smooth([[36, -62], [38, -48], [24, -45], [12, -50], [1, -47]], false, 4)] as P[];
    p.fill(cloth, "cloth", { line: 1 });
    p.shade(cloth, [[24, -80], [22, -42], [42, -42], [42, -80]], { k: 0.2, gap: 3 });
    p.fill(p.oval(17, -61, 6, 6), "gold", { line: 0.7 });
};

const camp = (p: Pen) => {
    // A fire: where the company stopped for the night.
    p.ground(0, 2, 20, 5, 0.3);
    for (const s of [-1, 1]) {
        p.line([[s * 14, 3], [-s * 10, -3]], 5, { even: true });
        p.line([[s * 14, 3], [-s * 10, -3]], 3.2, { even: true, color: p.color("wood") });
    }
    const flame = (w: number, h: number, stuff: Stuff) => p.fill(smooth([[-w, -3], [-w * 1.05, -h * 0.4], [-w * 0.3, -h * 0.62], [0, -h], [w * 0.5, -h * 0.6], [w * 1.05, -h * 0.35], [w * 0.9, -3]], true, 5), stuff, { line: 0.9 });
    flame(9, 34, "lava");
    flame(5.4, 20, "fire");
};

const mine = (p: Pen) => {
    p.ground(8, 1, 46, 8, 0.26);
    const rock: P[] = [...p.jag([-42, 2], [-18, -40], 0.1, 3), ...p.jag([-18, -40], [14, -46], 0.12, 2), ...p.jag([14, -46], [44, 2], 0.1, 3)];
    p.fill(rock, "stone", { to: p.look.id === "paint" ? "#8f8b68" : undefined, line: false });
    p.shade(rock, [[10, -50], [24, 4], [50, 4], [50, -50]], { k: 0.34, angle: 1.1, gap: 3.6 });
    p.line(rock, 1.1);
    p.fill([[-12, 2], [-10, -24], [10, -24], [12, 2]], "dark", { line: 0.8 });
    for (const s of [-1, 1]) p.fill([[s * 12, 2], [s * 10, -25], [s * 13.6, -25], [s * 16, 2]], "wood", { line: 0.9 });
    p.fill([[-17, -24], [-17, -29], [17, -30], [17, -25]], "wood", { line: 0.9 });
    for (const s of [-1, 1]) p.line([[s * 3, -8], [s * 7, 8]], 1, { even: true });
    for (let i = 0; i < 4 && p.sees(3); i++) p.line([[-5 - i * 1.1, -5 + i * 4], [5 + i * 1.1, -5 + i * 4]], 1, { even: true });
    p.fill([[20, 5], [18, -5], [34, -5], [32, 5]], "wood", { line: 1 });
    p.fill(smooth([[19, -5], [23, -10], [29, -10], [33, -5]], false, 3), "gold", { line: 0.8 });
    for (const x of [22, 30]) p.fill(p.oval(x, 6, 2.4, 2.4), "stoneDark", { line: 0.8 });
};

export const LANDMARKS: Stamp[] = [
    { id: "temple", name: "Temple", group: "landmarks", size: 100, box: [-52, -78, 62, 10], main: ["wall"], draw: temple },
    { id: "church", name: "Church", group: "landmarks", size: 80, box: [-42, -94, 54, 10], main: ["roofDark"], draw: church },
    { id: "cathedral", name: "Cathedral", group: "landmarks", size: 110, box: [-50, -108, 68, 12], main: ["roofDark"], draw: cathedral },
    { id: "monastery", name: "Monastery", group: "landmarks", size: 110, box: [-50, -104, 66, 12], main: ["roof"], draw: monastery },
    { id: "pyramid", name: "Pyramids", group: "landmarks", size: 130, box: [-56, -68, 76, 10], main: ["sand"], draw: pyramid },
    { id: "ziggurat", name: "Stepped temple", group: "landmarks", size: 110, box: [-52, -76, 66, 10], main: ["earth"], draw: ziggurat },
    { id: "standing-stones", name: "Stone circle", group: "landmarks", size: 100, box: [-50, -56, 56, 10], main: ["stone"], draw: standingStones },
    { id: "ruins", name: "Ruins", group: "landmarks", size: 100, box: [-50, -68, 58, 12], main: ["stone"], draw: ruins },
    { id: "broken-tower", name: "Broken tower", group: "landmarks", size: 65, box: [-32, -92, 40, 10], main: ["stone"], draw: brokenTower },
    { id: "dark-tower", name: "Dark tower", group: "landmarks", size: 80, box: [-34, -116, 50, 10], main: ["stoneDark"], draw: darkTower },
    { id: "magic-tower", name: "Wizard's tower", group: "landmarks", size: 75, box: [-32, -126, 40, 8], main: ["roofDark"], draw: magicTower },
    { id: "graves", name: "Graveyard", group: "landmarks", size: 85, box: [-48, -42, 50, 10], main: ["stone"], draw: graves },
    { id: "mausoleum", name: "Tomb", group: "landmarks", size: 80, box: [-34, -66, 48, 10], main: ["stone"], draw: mausoleum },
    { id: "skull", name: "Skull", group: "landmarks", size: 60, box: [-34, -70, 40, 10], main: ["bone"], draw: skull },
    { id: "dragon-bones", name: "Dragon bones", group: "landmarks", size: 120, box: [-76, -36, 58, 10], main: ["bone"], lying: true, draw: bones },
    { id: "battle", name: "Battle", group: "landmarks", size: 60, box: [-34, -66, 34, 10], draw: battlefield },
    { id: "obelisk", name: "Obelisk", group: "landmarks", size: 50, box: [-20, -96, 32, 8], main: ["stone"], draw: obelisk },
    { id: "statue", name: "Statue", group: "landmarks", size: 60, box: [-22, -102, 34, 8], main: ["stone"], draw: statue },
    { id: "arena", name: "Arena", group: "landmarks", size: 120, box: [-58, -52, 68, 14], main: ["wall"], draw: arena },
    { id: "portal", name: "Portal", group: "landmarks", size: 75, box: [-40, -78, 46, 10], main: ["glass"], draw: portal },
    { id: "mine", name: "Mine", group: "landmarks", size: 95, box: [-48, -56, 56, 14], main: ["stone"], draw: mine },
    { id: "springs", name: "Hot springs", group: "landmarks", size: 80, box: [-42, -36, 42, 14], main: ["water"], lying: true, draw: wonder },
    { id: "banner", name: "Banner", group: "landmarks", size: 60, box: [-12, -86, 44, 8], main: ["cloth"], draw: banner },
    { id: "campfire", name: "Campfire", group: "landmarks", size: 40, box: [-24, -42, 24, 10], draw: camp },
];

export { star };
