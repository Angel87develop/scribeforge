/// Trees, alone and in woods, and other plants.

import { smooth, type P, type Pen } from "../pen";
import type { Stamp } from "./stamp";

/** A fir: skirts of branches one over the other. */
function fir(p: Pen, x: number, y: number, w: number, h: number, snow = false) {
    const { r } = p;
    const tiers = p.sees(h / 9) ? (h > 34 ? 4 : 3) : 2;
    p.fill([[x - w * 0.09, y], [x - w * 0.07, y - h * 0.2], [x + w * 0.07, y - h * 0.2], [x + w * 0.09, y]], "trunk", { line: 0.8 });
    for (let i = 0; i < tiers; i++) {
        const k = i / tiers;
        const base = y - h * (0.12 + k * 0.66);
        const top = y - h * Math.min(1, 0.55 + k * 0.6);
        const half = w * 0.5 * (1 - k * 0.72);
        const n = 5;
        const hem: P[] = [];
        for (let j = 0; j <= n; j++) {
            const t = j / n;
            hem.push([x - half + half * 2 * t, base + (j % 2 ? h * 0.035 : -h * 0.015) + r.off(h * 0.012)]);
        }
        const shape: P[] = [[x + r.off(w * 0.02), top], ...hem.reverse()];
        p.fill(shape, "pine", { line: false });
        p.shade(shape, [[x, top], [x + half * 0.12, base + h * 0.05], [x + half * 1.1, base + h * 0.05]], { k: 0.34, angle: 1.2, gap: 2.8 });
        p.shine(shape, [[x, top], [x - half, base], [x - half * 0.42, base + 1]], 0.2);
        if (snow) {
            const cap: P[] = [[x, top], [x + half * 0.5, base - (base - top) * 0.42], [x + half * 0.16, base - (base - top) * 0.3], [x - half * 0.2, base - (base - top) * 0.14], [x - half * 0.72, base - (base - top) * 0.26]];
            p.fill(cap, "snow", { line: 0.35, a: 0.95 });
        }
        p.line([...shape, shape[0]], 0.9, { even: true });
    }
}

/** A round tree: some bunches of leaves on a trunk. */
function round(p: Pen, x: number, y: number, w: number, h: number) {
    const { r } = p;
    const lean = r.off(w * 0.05);
    p.fill([[x - w * 0.09, y], [x - w * 0.055 + lean, y - h * 0.45], [x + w * 0.055 + lean, y - h * 0.45], [x + w * 0.09, y]], "trunk", { line: 0.8 });
    const cy = y - h * 0.63;
    const crown = p.blob(x + lean, cy, w * 0.5, h * 0.38, p.sees(w / 12) ? r.int(8, 10) : 6, 0.17);
    p.fill(crown, "leaf", { line: false });
    p.shade(crown, [...p.oval(x + lean + w * 0.26, cy + h * 0.14, w * 0.42, h * 0.33)], { k: 0.3, angle: 1.1, gap: 2.9 });
    p.shine(crown, p.oval(x + lean - w * 0.15, cy - h * 0.16, w * 0.22, h * 0.14), 0.24);
    if (p.sees(w / 9)) {
        for (let i = 0; i < 3; i++) {
            const a = r.in(0.4, 2.6);
            const bx = x + lean + r.in(-0.26, 0.2) * w;
            const by = cy + r.in(-0.18, 0.16) * h;
            p.line(p.oval(bx, by, w * 0.11, h * 0.07, a + 2.4, a + 4.6), 0.6, { a: 0.6 });
        }
    }
    p.line(crown, 1, { closed: true, even: true });
}

const pine = (p: Pen) => {
    p.ground(7, 0, 24, 5, 0.3);
    fir(p, 0, 0, p.r.in(34, 42), p.r.in(64, 78));
};
const snowyPine = (p: Pen) => {
    p.ground(7, 0, 24, 5, 0.26);
    fir(p, 0, 0, p.r.in(36, 43), p.r.in(64, 76), true);
};
const oak = (p: Pen) => {
    p.ground(8, 0, 30, 6, 0.3);
    round(p, 0, 0, p.r.in(52, 62), p.r.in(60, 70));
};

const poplar = (p: Pen) => {
    const { r } = p;
    p.ground(5, 0, 16, 4, 0.3);
    const h = r.in(72, 84);
    p.fill([[-2, 0], [-1.6, -16], [1.6, -16], [2, 0]], "trunk", { line: 0.8 });
    const crown = smooth([[0, -h], [8, -h * 0.72], [10.5, -h * 0.42], [6, -h * 0.16], [0, -h * 0.11], [-6, -h * 0.16], [-10.5, -h * 0.42], [-8, -h * 0.72]], true, 5).map(([x, y], i): P => [x + (i % 2 ? 1 : -0.6), y]);
    p.fill(crown, "leafDark", { line: false });
    p.shade(crown, [[0, -h], [2, -h * 0.5], [1, 0], [14, 0], [14, -h]], { k: 0.3, angle: 1.4, gap: 2.8 });
    p.shine(crown, p.oval(-4, -h * 0.58, 3.6, h * 0.22), 0.2);
    p.line(crown, 1, { closed: true, even: true });
};

/** What a wood is made of: many small trees, the far ones first. */
const wood = (one: (p: Pen, x: number, y: number) => void, count: number, w = 46, d = 24) => (p: Pen) => {
    const { r } = p;
    p.ground(4, -d * 0.35, w + 12, d * 0.8, 0.26);
    const places: P[] = [];
    for (let tries = 0; places.length < count && tries < 220; tries++) {
        const a = r.in(0, 6.28);
        const k = Math.sqrt(r());
        const at: P = [Math.cos(a) * w * k, -d / 2 + (Math.sin(a) * d * k) / 1.35];
        if (places.every(([x, y]) => Math.hypot(x - at[0], (y - at[1]) * 1.7) > w * 0.27)) places.push(at);
    }
    places.sort((a, b) => a[1] - b[1]).forEach(([x, y]) => one(p, x, y));
};

const pineWood = wood((p, x, y) => fir(p, x, y, p.r.in(17, 21), p.r.in(29, 38)), 15);
const snowyWood = wood((p, x, y) => fir(p, x, y, p.r.in(17, 21), p.r.in(29, 37), true), 15);
const oakWood = wood((p, x, y) => round(p, x, y, p.r.in(22, 27), p.r.in(25, 30)), 14);
const mixedWood = wood((p, x, y) => (p.r.chance(0.5) ? round(p, x, y, p.r.in(21, 26), p.r.in(24, 29)) : fir(p, x, y, p.r.in(16, 20), p.r.in(30, 38))), 15);

function palmTree(p: Pen, x: number, y: number, h: number) {
    const { r } = p;
    const lean = r.off(h * 0.22);
    const bend = r.off(h * 0.08);
    const way = smooth([[x, y], [x + lean * 0.3 + bend, y - h * 0.5], [x + lean, y - h * 0.82]], false, 6);
    const trunk = [...way.map(([a, b], i): P => [a - h * 0.035 * (1 - (i / way.length) * 0.45), b]), ...[...way].reverse().map(([a, b], i): P => [a + h * 0.035 * (0.55 + (i / way.length) * 0.45), b])];
    p.fill(trunk, "wood", { line: 0.8 });
    const [tx, ty] = way[way.length - 1];
    const leaves = r.int(7, 8);
    for (let i = 0; i < leaves; i++) {
        const k = i / (leaves - 1);
        const a = Math.PI * (1.06 - k * 1.12) + r.off(0.1);
        const len = h * r.in(0.36, 0.44);
        const tip: P = [tx + Math.cos(a) * len, ty - Math.sin(a) * len * 0.52 + len * 0.36];
        const mid: P = [tx + Math.cos(a) * len * 0.55, ty - Math.sin(a) * len * 0.6 - len * 0.16];
        const upper = smooth([[tx, ty], mid, tip], false, 6);
        const lower = smooth([tip, [mid[0], mid[1] + len * 0.26], [tx, ty + 1]], false, 6).map(([a1, b1], j): P => [a1, b1 + (j % 2 ? len * 0.06 : 0)]);
        const leaf = [...upper, ...lower];
        p.fill(leaf, i % 2 ? "leaf" : "leafDark", { line: 0.75 });
    }
    if (p.sees(h * 0.05)) for (const d of [-1, 1]) p.fill(p.oval(tx + d * h * 0.035, ty + h * 0.045, h * 0.034), "wood", { line: 0.6 });
}

const palm = (p: Pen) => {
    p.ground(8, 0, 22, 5, 0.28);
    palmTree(p, 0, 0, p.r.in(72, 84));
};
const palms = (p: Pen) => {
    const { r } = p;
    p.ground(4, -2, 44, 8, 0.26);
    palmTree(p, r.in(-28, -18), -8, r.in(44, 54));
    palmTree(p, r.in(16, 28), -5, r.in(40, 52));
    palmTree(p, r.in(-6, 6), 0, r.in(52, 64));
};

const jungle = (p: Pen) => {
    const { r } = p;
    p.ground(4, -5, 56, 14, 0.3);
    const tall = (x: number, y: number) => {
        const h = r.in(44, 54);
        p.fill([[x - 1.8, y], [x - 1.3, y - h * 0.7], [x + 1.3, y - h * 0.7], [x + 1.8, y]], "trunk", { line: 0.7 });
        const crown = p.blob(x, y - h * 0.82, r.in(15, 19), r.in(8, 10), 8, 0.2);
        p.fill(crown, "leafDark", { line: false });
        p.shade(crown, p.oval(x + 5, y - h * 0.74, 15, 8), { k: 0.28, gap: 2.8 });
        p.shine(crown, p.oval(x - 5, y - h * 0.88, 7, 3), 0.22);
        p.line(crown, 0.95, { closed: true, even: true });
    };
    tall(r.in(-30, -20), -16);
    tall(r.in(16, 28), -18);
    round(p, -38, -8, 30, 26);
    palmTree(p, r.in(26, 34), -4, 38);
    tall(r.in(-6, 6), -10);
    round(p, r.in(-20, -12), -2, 30, 25);
    round(p, r.in(10, 18), 0, 32, 26);
    palmTree(p, r.in(-36, -30), 2, 30);
};

function bare(p: Pen, x: number, y: number, h: number, lean: number, width: number, depth: number) {
    const end: P = [x + Math.sin(lean) * h, y - Math.cos(lean) * h];
    const way = smooth([[x, y], [(x + end[0]) / 2 + p.r.off(h * 0.1), (y + end[1]) / 2], end], false, 4);
    // Thick where it starts and thin at its end.
    const side = (k: 1 | -1) =>
        way.map(([a, b], i): P => {
            const half = Math.max(0.3 / p.px, (width / 2) * (1 - (i / (way.length - 1)) * 0.62));
            return [a + Math.cos(lean) * half * k, b + Math.sin(lean) * half * k];
        });
    p.fill([...side(1), ...side(-1).reverse()], p.look.id === "paint" ? "#5d4835" : p.look.line, { line: false });
    if (depth === 0) return;
    const n = depth > 1 ? 3 : 2;
    for (let i = 0; i < n; i++) {
        const from = way[Math.floor(way.length * p.r.in(0.5, 0.95))];
        bare(p, from[0], from[1], h * p.r.in(0.45, 0.65), lean + (i % 2 ? 1 : -1) * p.r.in(0.35, 0.85), width * 0.6, depth - 1);
    }
}
const dead = (p: Pen) => {
    p.ground(6, 0, 18, 4, 0.24);
    bare(p, 0, 1, 34, p.r.off(0.12), 7, 3);
};
const deadWood = wood((p, x, y) => bare(p, x, y, p.r.in(13, 17), p.r.off(0.14), 3.2, 2), 12);

const bushes = (p: Pen) => {
    const { r } = p;
    p.ground(3, 0, 34, 6, 0.26);
    for (const [x, y, w] of [[-18, -4, 17], [16, -5, 18], [0, 0, 20]] as const) {
        const ry = w * 0.68;
        const shape = p.blob(x + r.off(3), y - ry * 0.72, w, ry, 8, 0.2).map(([a, b]): P => [a, Math.min(b, y)]);
        p.fill(shape, "leaf", { line: false });
        p.shade(shape, p.oval(x + w * 0.5, y - 2, w * 0.8, ry * 0.8), { k: 0.28, gap: 3 });
        p.shine(shape, p.oval(x - w * 0.35, y - ry, w * 0.34, ry * 0.26), 0.2);
        p.line(shape, 0.95, { closed: true, even: true });
    }
};

const cactus = (p: Pen) => {
    const { r } = p;
    p.ground(6, 0, 20, 4, 0.26);
    const arm = (x: number, side: number, y: number, up: number) => {
        const way = smooth([[x, y], [x + side * 11, y - 1], [x + side * 14, y - 8], [x + side * 14, y - up]], false, 6);
        p.line(way, 6.4, { even: true });
        p.line(way, 4.4, { even: true, color: p.color("leaf") });
    };
    const h = r.in(56, 66);
    arm(0, -1, -h * r.in(0.36, 0.46), r.in(18, 26));
    arm(0, 1, -h * r.in(0.48, 0.58), r.in(16, 22));
    const body: P[] = [[-5.5, 0], [-6, -h + 6], ...p.oval(0, -h + 6, 6, 6, Math.PI, Math.PI * 2), [6, -h + 6], [5.5, 0]];
    p.fill(body, "leaf", { line: false });
    p.shade(body, [[1.5, -h - 2], [1.5, 2], [8, 2], [8, -h]], { k: 0.28, angle: 1.5, gap: 2.2 });
    if (p.sees(3)) for (const x of [-2.6, 0.6]) p.line([[x, -h + 5], [x, -h / 2], [x, -2]], 0.45, { a: 0.5 });
    p.line(body, 1, { even: true });
};

const mushrooms = (p: Pen) => {
    const { r } = p;
    p.ground(4, 0, 34, 6, 0.28);
    const one = (x: number, y: number, w: number, h: number) => {
        p.fill([[x - w * 0.16, y], [x - w * 0.11, y - h * 0.7], [x + w * 0.11, y - h * 0.7], [x + w * 0.16, y]], "bone", { line: 0.9 });
        const cap = smooth([[x - w * 0.5, y - h * 0.56], [x - w * 0.36, y - h * 0.84], [x, y - h], [x + w * 0.36, y - h * 0.84], [x + w * 0.5, y - h * 0.56], [x, y - h * 0.5]], true, 6);
        p.fill(cap, "cloth", { line: false });
        p.shade(cap, p.oval(x + w * 0.3, y - h * 0.58, w * 0.4, h * 0.3), { k: 0.28, gap: 2.8 });
        if (p.sees(4)) for (const [dx, dy, s] of [[-0.2, 0.78, 0.06], [0.1, 0.86, 0.05], [0.24, 0.7, 0.06], [-0.04, 0.66, 0.045]]) p.fill(p.oval(x + dx * w, y - dy * h, s * w, s * w * 0.8), "bone", { line: 0.4 });
        p.line(cap, 1, { closed: true, even: true });
    };
    one(r.in(-26, -20), -4, 30, r.in(34, 42));
    one(r.in(18, 26), -3, 28, r.in(26, 34));
    one(r.off(4), 0, 42, r.in(54, 64));
};

const reeds = (p: Pen) => {
    const { r } = p;
    for (let i = 0; i < 15; i++) {
        const x = r.in(-26, 26);
        const y = r.in(-8, 2);
        const h = r.in(14, 28);
        const lean = r.off(6);
        p.line([[x, y], [x + lean * 0.4, y - h * 0.6], [x + lean, y - h]], 0.9, { color: p.look.id === "paint" ? (r.chance(0.5) ? "#5d7a3a" : "#7f8f45") : p.look.line });
        if (i % 4 === 0 && p.sees(3)) p.fill(p.oval(x + lean, y - h - 2, 1.5, 4), "wood", { line: 0.5 });
    }
    for (let i = 0; i < 4; i++) {
        const x = r.in(-30, 18);
        const y = r.in(-5, 5);
        p.line([[x, y], [x + 6, y + 0.8], [x + 13, y]], 0.5, { a: 0.5 });
    }
};

const grass = (p: Pen) => {
    const { r } = p;
    for (let i = 0; i < 6; i++) {
        const x = r.in(-28, 28);
        const y = r.in(-14, 2);
        for (let j = -2; j <= 2; j++) p.line([[x + j, y], [x + j * 1.7, y - 5], [x + j * 2.6 + r.off(0.6), y - r.in(7, 11)]], 0.75, { color: p.look.id === "paint" ? "#56713a" : p.look.line, a: 0.9 });
    }
};

const willow = (p: Pen) => {
    const { r } = p;
    p.ground(8, 0, 32, 6, 0.3);
    p.fill([[-5, 0], [-3, -32], [3, -32], [6, 0]], "trunk", { line: 0.9 });
    const crown = [...smooth([[-32, -12], [-31, -38], [-14, -60], [10, -61], [30, -40], [33, -12]], false, 6)];
    const hem: P[] = [];
    for (let i = 0; i <= 20; i++) hem.push([33 - i * 3.25, i % 2 ? -19 + r.off(4) - Math.abs(10 - i) * 0.4 : -9 + r.off(5)]);
    const shape = [...crown, ...hem];
    p.fill(shape, "leaf", { line: false });
    p.shade(shape, [[10, -62], [12, 0], [40, 0], [40, -60]], { k: 0.26, angle: 1.5, gap: 3.2 });
    for (let i = 0; i < 9 && p.sees(3); i++) {
        const x = -26 + i * 6.5;
        p.line([[x * 0.5, -54 + Math.abs(x) * 0.3], [x * 0.92, -36], [x, -14 + r.off(3)]], 0.55, { a: 0.55 });
    }
    p.line(shape, 1, { closed: true, even: true });
};

const greatTree = (p: Pen) => {
    const { r } = p;
    p.ground(6, 2, 62, 11, 0.32);
    const trunk = [...smooth([[-30, 3], [-13, -8], [-9, -34], [-16, -56]], false, 6), ...smooth([[16, -56], [9, -34], [14, -8], [32, 3]], false, 6), [12, 0], [0, 4], [-12, 1]] as P[];
    p.fill(trunk, "trunk", { line: false });
    p.shade(trunk, [[2, -58], [4, 6], [36, 6], [20, -58]], { k: 0.32, angle: 1.45, gap: 3 });
    for (let i = 0; i < 5 && p.sees(3); i++) p.line([[-8 + i * 4, -48], [-6 + i * 3.4, -24], [-12 + i * 6, 0]], 0.5, { a: 0.5 });
    p.line(trunk, 1, { closed: true, even: true });
    for (const [x, y, rx, ry] of [[-32, -62, 25, 17], [32, -64, 26, 17], [-14, -86, 28, 18], [18, -88, 27, 17], [0, -66, 34, 19]] as const) {
        const b = p.blob(x + r.off(3), y, rx, ry, 10, 0.15);
        p.fill(b, "leaf", { line: false });
        p.shade(b, p.oval(x + rx * 0.5, y + ry * 0.5, rx * 0.85, ry * 0.8), { k: 0.28, gap: 3.4 });
        p.shine(b, p.oval(x - rx * 0.35, y - ry * 0.45, rx * 0.4, ry * 0.3), 0.22);
        p.line(b, 1, { closed: true, even: true });
    }
};

export const TREES: Stamp[] = [
    { id: "pine-wood", name: "Pine wood", group: "trees", size: 110, box: [-64, -66, 68, 10], main: ["pine"], draw: pineWood },
    { id: "oak-wood", name: "Leafy wood", group: "trees", size: 110, box: [-66, -58, 70, 10], main: ["leaf"], draw: oakWood },
    { id: "mixed-wood", name: "Mixed wood", group: "trees", size: 110, box: [-66, -66, 70, 10], main: ["leaf", "pine"], draw: mixedWood },
    { id: "snowy-wood", name: "Snowy wood", group: "trees", size: 110, box: [-64, -66, 68, 10], main: ["pine"], draw: snowyWood },
    { id: "jungle", name: "Jungle", group: "trees", size: 120, box: [-64, -76, 66, 12], main: ["leaf", "leafDark"], draw: jungle },
    { id: "palms", name: "Palm trees", group: "trees", size: 90, box: [-62, -76, 64, 10], main: ["leaf", "leafDark"], draw: palms },
    { id: "dead-wood", name: "Dead wood", group: "trees", size: 110, box: [-66, -54, 70, 10], draw: deadWood },
    { id: "pine", name: "Pine", group: "trees", size: 55, box: [-26, -84, 34, 8], main: ["pine"], draw: pine },
    { id: "snowy-pine", name: "Snowy pine", group: "trees", size: 55, box: [-26, -84, 34, 8], main: ["pine"], draw: snowyPine },
    { id: "oak", name: "Tree", group: "trees", size: 55, box: [-36, -78, 42, 8], main: ["leaf"], draw: oak },
    { id: "poplar", name: "Poplar", group: "trees", size: 50, box: [-16, -90, 24, 6], main: ["leafDark"], draw: poplar },
    { id: "willow", name: "Willow", group: "trees", size: 60, box: [-38, -68, 44, 8], main: ["leaf"], draw: willow },
    { id: "palm", name: "Palm tree", group: "trees", size: 55, box: [-48, -98, 48, 8], main: ["leaf", "leafDark"], draw: palm },
    { id: "dead-tree", name: "Dead tree", group: "trees", size: 60, box: [-46, -86, 46, 6], draw: dead },
    { id: "great-tree", name: "Great tree", group: "trees", size: 130, box: [-64, -112, 70, 16], main: ["leaf"], draw: greatTree },
    { id: "bushes", name: "Bushes", group: "trees", size: 60, box: [-42, -32, 44, 8], main: ["leaf"], draw: bushes },
    { id: "cactus", name: "Cactus", group: "trees", size: 50, box: [-22, -72, 28, 6], main: ["leaf"], draw: cactus },
    { id: "mushrooms", name: "Giant mushrooms", group: "trees", size: 70, box: [-46, -70, 46, 8], main: ["cloth"], draw: mushrooms },
    { id: "reeds", name: "Reeds", group: "trees", size: 60, box: [-38, -42, 38, 10], lying: true, draw: reeds },
    { id: "grass", name: "Grass", group: "trees", size: 55, box: [-38, -30, 38, 8], lying: true, draw: grass },
];
