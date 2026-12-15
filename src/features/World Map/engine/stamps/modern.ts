/// What a story of today, or of tomorrow, needs on its map.

import { lerp, smooth, type P, type Pen } from "../pen";
import type { Stamp } from "./stamp";

function block(p: Pen, x: number, y: number, w: number, h: number, stuff: "wall" | "wallDark" | "stone" | "glass" = "wall", top: "flat" | "mast" | "slope" | "step" = "flat") {
    const front = p.box(x - w / 2, y - h, w * 0.66, h);
    const x1 = x - w / 2 + w * 0.66;
    const side: P[] = [[x1, y], [x1, y - h], [x + w / 2, y - h + w * 0.1], [x + w / 2, y - w * 0.1]];
    if (top === "step") block(p, x - w * 0.04, y - h + 1, w * 0.6, h * 0.2, stuff);
    if (top === "mast") p.line([[x - w * 0.16, y - h], [x - w * 0.16, y - h - w * 0.8]], 0.9, { even: true });
    if (top === "slope") {
        p.fill([[x - w / 2, y - h], [x1, y - h - w * 0.5], [x1, y - h]], stuff, { line: 0.9 });
        p.fill([[x1, y - h], [x1, y - h - w * 0.5], [x + w / 2, y - h + w * 0.1]], stuff, { line: 0.9 });
    }
    p.fill(front, stuff, { line: 0.9 });
    p.fill(side, stuff, { line: 0.9 });
    p.shade(side, side, { k: 0.3, angle: 1.5, gap: 2.2 });
    const rows = Math.max(2, Math.round(h / 6));
    if (!p.sees(h / rows / 2.4)) return;
    for (let i = 0; i < rows; i++) {
        const wy = y - h + (h * (i + 0.5)) / (rows + 0.3);
        for (let j = 0; j < 3; j++) p.fill(p.box(x - w / 2 + w * (0.08 + j * 0.2), wy, w * 0.11, (h / rows) * 0.42), "dark", { line: false, a: 0.75 });
    }
}

const skyline = (p: Pen) => {
    const { r } = p;
    p.ground(4, -8, 72, 18, 0.26);
    for (const [x, w, h, top] of [[-44, 16, 34, "flat"], [-26, 17, 58, "step"], [-6, 18, 82, "mast"], [15, 17, 66, "slope"], [34, 16, 48, "flat"], [50, 15, 30, "flat"]] as const) block(p, x, -16, w, h + r.off(5), r.pick(["wall", "glass", "wallDark"]), top);
    for (const [x, w, h] of [[-54, 17, 18], [-35, 19, 27], [-13, 18, 34], [6, 20, 25], [26, 18, 31], [45, 19, 20]] as const) block(p, x, r.in(-4, 2), w, h + r.off(4), r.pick(["wall", "stone", "wallDark"]), r.chance(0.3) ? "mast" : "flat");
};

const suburb = (p: Pen) => {
    p.ground(4, -6, 52, 13, 0.24);
    const home = (x: number, y: number, w: number) => {
        p.fill(p.box(x - w / 2, y - w * 0.38, w, w * 0.38), "wall", { line: 0.9 });
        p.fill([[x - w * 0.58, y - w * 0.36], [x - w * 0.4, y - w * 0.72], [x + w * 0.4, y - w * 0.72], [x + w * 0.58, y - w * 0.36]], p.r.chance(0.5) ? "roof" : "roofDark", { line: 1 });
        p.fill(p.box(x - w * 0.38, y - w * 0.27, w * 0.2, w * 0.14), "glass", { line: 0.6 });
        p.fill(p.box(x - w * 0.06, y - w * 0.28, w * 0.13, w * 0.28), "dark", { line: 0.5 });
        p.fill(p.box(x + w * 0.18, y - w * 0.27, w * 0.2, w * 0.14), "glass", { line: 0.6 });
    };
    for (const [x, y] of [[-34, -19], [-5, -21], [25, -19], [-22, -1], [10, 1], [40, -2]]) home(x, y, 24);
};

const factory = (p: Pen) => {
    p.ground(6, 0, 52, 8, 0.28);
    for (const [x, h] of [[-32, 62], [-18, 54]]) {
        p.fill([[x - 4.5, -18], [x - 3, -h], [x + 3, -h], [x + 4.5, -18]], "cloth", { line: 1 });
        p.shade([[x - 4.5, -18], [x - 3, -h], [x + 3, -h], [x + 4.5, -18]], p.box(x + 0.6, -h, 6, h), { k: 0.28, angle: 1.5, gap: 2 });
        for (let i = 2; i >= 0; i--) p.fill(p.blob(x + 4 + i * 9, -h - 7 - i * 5, 5 + i * 2.6, 3.6 + i * 1.8, 6, 0.22), "stone", { line: 0.6, a: 0.8 });
    }
    p.fill(p.box(-42, -25, 88, 26), "wallDark", { line: 1 });
    const roof: P[] = [[-42, -25]];
    for (let i = 0; i < 4; i++) roof.push([-42 + i * 22, -38], [-42 + (i + 1) * 22, -25]);
    p.fill(roof, "stone", { line: 1 });
    p.shade(p.box(-42, -25, 88, 26), p.box(22, -26, 26, 28), { k: 0.24, angle: 1.5, gap: 2.8 });
    if (p.sees(3)) for (let i = 0; i < 7; i++) p.fill(p.box(-37 + i * 12, -17, 7, 7), "glass", { line: 0.6 });
};

const airport = (p: Pen) => {
    p.ground(0, 0, 50, 10, 0.16);
    p.fill([[-56, -2], [44, -18], [54, -11], [-46, 6]], "stoneDark", { line: 0.9, a: p.look.hatch ? 0.5 : 0.9 });
    for (let i = 0; i < 6; i++) p.line([[lerp(-44, 40, i / 6), lerp(0.4, -13, i / 6)], [lerp(-44, 40, (i + 0.5) / 6), lerp(0.4, -13, (i + 0.5) / 6)]], 1, { even: true, color: p.look.hatch ? undefined : "#ffffff" });
    p.c.save();
    p.c.translate(2, -30);
    p.c.rotate(-0.32);
    p.fill(smooth([[-34, -1], [-24, -5], [20, -5.4], [32, -2], [34, 1], [26, 3.6], [-24, 3]], true, 4), "snow", { line: 1 });
    p.fill([[8, 0], [-8, 22], [-15, 22], [-6, 0]], "snow", { line: 1 });
    p.fill([[4, -5], [-7, -19], [-13, -19], [-6, -5]], "snow", { line: 1 });
    p.fill([[-24, -4], [-33, -16], [-38, -16], [-33, -2]], "cloth", { line: 1 });
    p.c.restore();
};

const radio = (p: Pen) => {
    p.ground(5, 0, 22, 5, 0.26);
    const half = (k: number) => lerp(14, 1.4, Math.sqrt(k));
    for (const s of [-1, 1]) p.line(Array.from({ length: 9 }, (_, i): P => [s * half(i / 8), -i * 11]), 1.6, { even: true });
    for (let i = 0; i < 8; i++) {
        const [a, b] = [half(i / 8), half((i + 1) / 8)];
        p.line([[-a, -i * 11], [b, -(i + 1) * 11]], 0.8);
        p.line([[a, -i * 11], [-b, -(i + 1) * 11]], 0.8);
    }
    p.line([[0, -88], [0, -102]], 1.4, { even: true });
    for (const s of [-1, 1]) for (const k of [8, 14]) p.line(p.oval(0, -101, k, k, s > 0 ? -0.7 : Math.PI - 0.7, s > 0 ? 0.7 : Math.PI + 0.7), 1, { a: 0.8 });
};

const dish = (p: Pen) => {
    p.ground(5, 0, 26, 5, 0.26);
    p.fill([[-14, 1], [-5, -26], [5, -26], [14, 1]], "stone", { line: 1 });
    p.c.save();
    p.c.translate(0, -38);
    p.c.rotate(-0.6);
    p.fill(p.oval(0, 0, 32, 11), "wall", { line: 1.1 });
    p.fill([...p.oval(0, 0, 32, 11, 0, Math.PI), ...smooth([[-24, 10], [0, 19], [24, 10]], false, 3)], "stone", { line: 1 });
    p.line([[0, 2], [0, -22]], 1.4, { even: true });
    p.line([[-18, -4], [0, -22], [18, -4]], 0.8);
    p.fill(p.oval(0, -23, 2.6, 2.6), "cloth", { line: 0.8 });
    p.c.restore();
};

const rocket = (p: Pen) => {
    p.ground(4, 0, 34, 6, 0.26);
    for (const y of [-12, -30, -48, -66]) {
        p.line([[20, y], [32, y]], 0.9);
        p.line([[20, y], [32, y - 16]], 0.7);
    }
    for (const x of [20, 32]) p.line([[x, 0], [x, -82]], 1.5, { even: true });
    for (const s of [-1, 1]) p.fill([[s * 8, -8], [s * 19, 2], [s * 18, -14], [s * 9, -32]], "cloth", { line: 1 });
    const body = [...smooth([[-9, -4], [-11, -40], [-8, -70], [0, -92]], false, 5), ...smooth([[0, -92], [8, -70], [11, -40], [9, -4]], false, 5)] as P[];
    p.fill(body, "snow", { line: 1.1 });
    p.shade(body, [[2, -94], [4, 0], [16, 0], [14, -94]], { k: 0.26, angle: 1.5, gap: 2.4 });
    p.fill([[-7.4, -72], ...smooth([[-5, -81], [0, -92], [5, -81]], false, 3), [7.4, -72]], "cloth", { line: 0.9 });
    p.fill(p.oval(0, -55, 4.6, 4.6), "glass", { line: 1 });
};

const domes = (p: Pen) => {
    p.ground(4, -4, 56, 12, 0.24);
    const one = (x: number, y: number, w: number) => {
        const shape = p.oval(x, y, w, w * 0.86, Math.PI, Math.PI * 2);
        p.fill([...shape, ...p.oval(x, y, w, w * 0.2, 0, Math.PI)], "glass", { line: 1, a: 0.92 });
        for (const k of [0.34, 0.7]) p.line(p.oval(x, y, w * k, w * 0.86, Math.PI, Math.PI * 2), 0.6, { a: 0.6 });
        for (const k of [0.4, 0.75]) p.line(p.oval(x, y - w * 0.86 * k, w * Math.sqrt(1 - k * k), w * 0.1, 0, Math.PI), 0.6, { a: 0.6 });
        p.shine(shape, p.oval(x - w * 0.4, y - w * 0.5, w * 0.16, w * 0.24), 0.5);
        p.fill([[x - 4, y + w * 0.2], [x - 4, y - 5], ...p.oval(x, y - 5, 4, 4, Math.PI, Math.PI * 2), [x + 4, y - 5], [x + 4, y + w * 0.2]], "dark", { line: 0.8 });
    };
    one(-28, -12, 18);
    one(28, -11, 19);
    one(0, 0, 26);
};

const train = (p: Pen) => {
    p.ground(2, 1, 50, 5, 0.26);
    p.line([[-54, 1.5], [54, 1.5]], 1.2, { even: true });
    for (let i = 0; i < 12 && p.sees(3); i++) p.line([[-52 + i * 9.4, 1.5], [-54 + i * 9.4, 5]], 1.2, { even: true });
    for (const x of [-41, -15]) {
        p.fill(p.box(x - 11.5, -20, 23, 16), "roof", { line: 1 });
        p.fill(p.box(x - 13, -22, 26, 3), "roofDark", { line: 0.9 });
        for (const k of [-7, 0, 7]) p.fill(p.box(x + k - 2.4, -16, 4.8, 5), "glass", { line: 0.6 });
    }
    p.fill(p.box(3, -27, 14, 23), "roofDark", { line: 1 });
    p.fill(p.box(6, -23, 7, 7), "glass", { line: 0.6 });
    p.fill([[17, -20], ...smooth([[40, -20], [44, -14], [42, -5]], false, 3), [17, -5]], "stoneDark", { line: 1 });
    p.fill([[33, -20], [31, -31], [39, -31], [37, -20]], "stoneDark", { line: 0.9 });
    for (let i = 2; i >= 0; i--) p.fill(p.blob(32 - i * 10, -38 - i * 5, 5 + i * 2.4, 4 + i * 1.8, 6, 0.22), "snow", { line: 0.6, a: 0.85 });
    for (const x of [-48, -34, -22, -8, 9, 24, 35]) p.fill(p.oval(x, -2, 3.8, 3.8), "dark", { line: 0.8 });
};

const plant = (p: Pen) => {
    p.ground(6, 0, 52, 8, 0.28);
    for (const [x, y, w] of [[-24, -6, 34], [18, 0, 40]] as const) {
        const shape = [...smooth([[x - w / 2, y], [x - w * 0.28, y - w * 0.8], [x - w * 0.34, y - w * 1.35]], false, 6), ...smooth([[x + w * 0.34, y - w * 1.35], [x + w * 0.28, y - w * 0.8], [x + w / 2, y]], false, 6)] as P[];
        for (let i = 2; i >= 0; i--) p.fill(p.blob(x + i * 7, y - w * 1.35 - 5 - i * 8, 9 + i * 4, 6 + i * 2.6, 7, 0.2), "snow", { line: 0.6, a: 0.82 });
        p.fill(shape, "wall", { line: 1 });
        p.shade(shape, p.box(x + w * 0.08, y - w * 1.4, w, w * 1.5), { k: 0.26, angle: 1.5, gap: 2.8 });
        p.fill(p.oval(x, y - w * 1.35, w * 0.34, w * 0.07), "dark", { line: 0.8 });
    }
    p.fill(p.box(-46, -12, 26, 13), "stone", { line: 1 });
};

const ufo = (p: Pen) => {
    if (!p.look.hatch) p.fill([[-12, -42], [12, -42], [26, 2], [-26, 2]], "#fff2a8", { line: false, a: 0.35 });
    else for (const s of [-1, -0.4, 0.4, 1]) p.line([[s * 12, -40], [s * 26, 2]], 0.6, { a: 0.5 });
    p.line(p.oval(0, 2, 26, 6), 0.8, { closed: true, a: 0.6 });
    p.fill(p.oval(0, -62, 17, 17, Math.PI, Math.PI * 2), "glass", { line: 1 });
    p.fill(p.oval(0, -55, 36, 11), "stone", { line: 1.1 });
    p.shade(p.oval(0, -55, 36, 11), p.oval(8, -48, 34, 9), { k: 0.3, gap: 2.8 });
    for (let i = -2; i <= 2; i++) p.fill(p.oval(i * 12, -51 - Math.abs(i) * 1.4, 2.6, 2), "fire", { line: 0.6 });
};

export const MODERN: Stamp[] = [
    { id: "skyline", name: "Modern city", group: "modern", size: 150, box: [-68, -118, 72, 16], main: ["wall", "glass"], draw: skyline },
    { id: "suburb", name: "Modern town", group: "modern", size: 110, box: [-54, -42, 58, 12], main: ["roof", "roofDark"], draw: suburb },
    { id: "factory", name: "Factory", group: "modern", size: 100, box: [-52, -88, 62, 12], main: ["cloth"], draw: factory },
    { id: "power-plant", name: "Power plant", group: "modern", size: 100, box: [-54, -86, 62, 12], main: ["wall"], draw: plant },
    { id: "airport", name: "Airport", group: "modern", size: 105, box: [-62, -60, 60, 12], main: ["cloth"], draw: airport },
    { id: "train", name: "Train", group: "modern", size: 100, box: [-60, -60, 60, 10], main: ["roof"], draw: train },
    { id: "radio-tower", name: "Radio tower", group: "modern", size: 50, box: [-22, -122, 30, 8], draw: radio },
    { id: "observatory", name: "Radio telescope", group: "modern", size: 75, box: [-40, -72, 44, 8], main: ["wall"], draw: dish },
    { id: "rocket", name: "Spaceport", group: "modern", size: 70, box: [-30, -100, 44, 10], main: ["cloth"], draw: rocket },
    { id: "domes", name: "Domed colony", group: "modern", size: 110, box: [-54, -34, 64, 12], main: ["glass"], draw: domes },
    { id: "ufo", name: "Flying saucer", group: "modern", size: 70, box: [-42, -86, 42, 12], main: ["stone"], draw: ufo },
];
