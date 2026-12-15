/// Marks and ornaments: the compass, the scrolls for the titles, crosses.

import { lerp, smooth, type P, type Pen, type Stuff } from "../pen";
import { star } from "./landmarks";
import type { Stamp } from "./stamp";

const turn = (a: number, d: number, cy = -50): P => [Math.sin(a) * d, cy - Math.cos(a) * d];

/** One point of a compass: half of it light and half of it dark. */
function ray(p: Pen, a: number, long: number, wide: number, light: Stuff = "snow", dark: Stuff = "dark") {
    const tip = turn(a, long);
    const l = turn(a - Math.PI / 4, wide);
    const r = turn(a + Math.PI / 4, wide);
    p.fill([tip, l, [0, -50]], light, { line: 0.9 });
    p.fill([tip, [0, -50], r], dark, { line: 0.9 });
}

const letter = (p: Pen, text: string, x: number, y: number, size: number) => {
    p.c.save();
    p.c.font = `600 ${size}px "Palatino Linotype", "Book Antiqua", Georgia, serif`;
    p.c.textAlign = "center";
    p.c.textBaseline = "middle";
    p.c.fillStyle = p.look.line;
    p.c.fillText(text, x, y + size * 0.06);
    p.c.restore();
};

const compass = (p: Pen) => {
    p.line(p.oval(0, -50, 33, 33), 1, { closed: true, even: true });
    p.line(p.oval(0, -50, 30, 30), 0.6, { closed: true, even: true });
    for (let i = 0; i < 32 && p.sees(3); i++) p.line([turn((i * Math.PI) / 16, 30), turn((i * Math.PI) / 16, i % 4 ? 31.8 : 33)], 0.7, { even: true });
    for (let i = 0; i < 4; i++) ray(p, Math.PI / 4 + (i * Math.PI) / 2, 25, 8);
    for (let i = 0; i < 4; i++) ray(p, (i * Math.PI) / 2, 41, 10, "snow", i === 0 ? "cloth" : "dark");
    p.fill(p.oval(0, -50, 3.4, 3.4), "gold", { line: 0.8 });
    letter(p, "N", 0, -98, 12);
};

const rose = (p: Pen) => {
    p.fill(p.oval(0, -50, 44, 44), "sand", { line: 1.3, a: p.look.hatch ? 0.35 : 0.9 });
    p.line(p.oval(0, -50, 40, 40), 0.6, { closed: true, even: true });
    for (let i = 0; i < 8; i++) ray(p, Math.PI / 8 + (i * Math.PI) / 4, 24, 5, "wall", "stoneDark");
    for (let i = 0; i < 4; i++) ray(p, Math.PI / 4 + (i * Math.PI) / 2, 33, 8.5, "wall", "roofDark");
    for (let i = 0; i < 4; i++) ray(p, (i * Math.PI) / 2, 41, 11, "snow", "cloth");
    p.fill(p.oval(0, -50, 7, 7), "gold", { line: 1 });
    p.fill(p.oval(0, -50, 3, 3), "cloth", { line: 0.8 });
    for (let i = 0; i < 4; i++) letter(p, ["N", "E", "S", "W"][i], ...turn((i * Math.PI) / 2, 51), 10);
};

const arrow = (p: Pen) => {
    p.fill([[0, -86], [-13, -26], [0, -36]], "snow", { line: 1.1 });
    p.fill([[0, -86], [13, -26], [0, -36]], "dark", { line: 1.1 });
    p.line(p.oval(0, -30, 22, 22, 0.5, Math.PI - 0.5), 1, { even: true });
    letter(p, "N", 0, -95, 15);
};

/** A ribbon for the title, with its ends folded back. */
const ribbon = (p: Pen) => {
    const wave = (x: number) => -20 - Math.cos((x / 78) * 1.5) * 8;
    const strip = (x0: number, x1: number, d: number, h: number) => {
        const top: P[] = [];
        const low: P[] = [];
        for (let i = 0; i <= 14; i++) {
            const x = lerp(x0, x1, i / 14);
            top.push([x, wave(x) + d]);
            low.push([x, wave(x) + d + h]);
        }
        return { top, low };
    };
    for (const s of [-1, 1]) {
        const { top, low } = strip(s * 58, s * 98, 9, 22);
        const shape: P[] = [...top, [s * 88, wave(s * 98) + 21], ...[...low].reverse()];
        p.fill(shape, "sand", { line: 1.1 });
        p.shade(shape, p.box(s > 0 ? 56 : -76, -40, 20, 60), { k: 0.24, angle: 1.3, gap: 2.8 });
        const x = s * 66;
        p.fill([[s * 58, wave(s * 58) + 31], [x, wave(x) + 23], [x, wave(x) + 14]], "dark", { line: 0.8, a: 0.8 });
    }
    const { top, low } = strip(-68, 68, 0, 24);
    p.fill([...top, ...[...low].reverse()], "sand", { line: 1.2 });
    for (const s of [-1, 1]) for (const d of [0, 1, 2]) p.line([[s * (64 - d * 3), wave(64) + 4 + d], [s * (60 - d * 4), wave(60) + 12]], 0.5, { a: 0.5 });
};

/** An old parchment with rolled ends. */
const scroll = (p: Pen) => {
    const sheet: P[] = [...p.jag([-70, -62], [70, -62], 0.008, 3), ...p.jag([70, 0], [-70, 0], 0.008, 3)];
    p.fill(sheet, "sand", { line: 1.1 });
    p.line([[-62, -56], [62, -56], [62, -6], [-62, -6], [-62, -56]], 0.6, { a: 0.7, even: true });
    for (const s of [-1, 1]) {
        const roll: P[] = [[s * 68, -66], [s * 78, -66], [s * 78, 4], [s * 68, 4]];
        p.fill(roll, "sand", { line: 1.1 });
        p.shade(roll, p.box(s > 0 ? 73 : -73, -68, 6, 74), { k: 0.26, angle: 1.5, gap: 2 });
        p.fill(p.oval(s * 73, -66, 5, 2.4), "wood", { line: 0.9 });
        p.fill(p.oval(s * 73, 4, 5, 2.4), "wood", { line: 0.9 });
    }
};

const cartouche = (p: Pen) => {
    const corner = (sx: number, sy: number): P[] => smooth([[sx * 78, -32 + sy * 12], [sx * 70, -32 + sy * 20], [sx * 74, -32 + sy * 31], [sx * 60, -32 + sy * 30], [sx * 50, -32 + sy * 34]], false, 4);
    const rim = [...corner(-1, -1), ...smooth([[-30, -68], [0, -72], [30, -68]], false, 4), ...corner(1, -1).reverse(), ...corner(1, 1), ...smooth([[30, 4], [0, 8], [-30, 4]], false, 4), ...corner(-1, 1).reverse()] as P[];
    p.fill(rim, "wood", { line: 1.2 });
    const inner = rim.map(([x, y]): P => [x * 0.9, -32 + (y + 32) * 0.82]);
    p.fill(inner, "sand", { line: 0.9 });
    for (const s of [-1, 1]) for (const t of [-1, 1]) {
        const c = smooth([[s * 72, -32 + t * 24], [s * 84, -32 + t * 30], [s * 86, -32 + t * 18], [s * 78, -32 + t * 14]], false, 5);
        p.line(c, 1.8, { even: true });
    }
};

const cross = (p: Pen) => {
    const { r } = p;
    const stroke = (a: P, b: P) => {
        const way = smooth([a, [(a[0] + b[0]) / 2 + r.off(2), (a[1] + b[1]) / 2 + r.off(2)], b], false, 5);
        p.line(way, 7, { color: p.look.hatch ? p.look.line : p.color("cloth") });
    };
    stroke([-19, -38], [19, -2]);
    stroke([18, -39], [-18, -1]);
};

const pin = (p: Pen) => {
    p.ground(0, 0, 9, 3, 0.34);
    const shape = [[0, 0], ...smooth([[-8, -15], [-17, -33], [-12, -50], [0, -56], [12, -50], [17, -33], [8, -15]], false, 5)] as P[];
    p.fill(shape, "cloth", { line: 1.1 });
    p.shine(shape, p.oval(-8, -44, 3, 6), 0.35);
    p.fill(p.oval(0, -38, 6, 6), "snow", { line: 0.9 });
};

const dot = (p: Pen) => {
    p.fill(p.oval(0, -12, 12, 12), "snow", { line: 1.6 });
    p.fill(p.oval(0, -12, 6, 6), "dark", { line: 0.8 });
};
const bigDot = (p: Pen) => {
    const s: P[] = [];
    for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        const d = i % 2 ? 4.2 : 9.6;
        s.push([Math.sin(a) * d, -14 - Math.cos(a) * d]);
    }
    p.fill(p.oval(0, -14, 14, 14), "snow", { line: 1.6 });
    p.fill(s, "dark", { line: 0.8 });
};
const square = (p: Pen) => {
    p.fill(p.box(-10, -20, 20, 20), "snow", { line: 1.6 });
    p.fill(p.box(-4.6, -14.6, 9.2, 9.2), "dark", { line: 0.7 });
};

const shield = (p: Pen) => {
    const shape = [[-24, -60], [24, -60], ...smooth([[24, -34], [15, -13], [0, 0], [-15, -13], [-24, -34]], false, 5)] as P[];
    p.fill(shape, "cloth", { line: 1.3 });
    p.c.save();
    p.c.beginPath();
    shape.forEach(([x, y], i) => (i ? p.c.lineTo(x, y) : p.c.moveTo(x, y)));
    p.c.clip();
    p.fill([[0, -62], [26, -62], [26, -32], [0, -32]], "snow", { line: 0.8 });
    p.fill([[-26, -32], [0, -32], [0, 2], [-26, 2]], "snow", { line: 0.8 });
    p.c.restore();
    star(p, -12, -46, 7);
    star(p, 10, -20, 6);
    p.line([...shape, shape[0]], 1.5, { even: true });
};

const crown = (p: Pen) => {
    const shape: P[] = [[-24, -2], [-30, -32], [-15, -18], [0, -42], [15, -18], [30, -32], [24, -2]];
    p.fill(shape, "gold", { line: 1.2 });
    p.shade(shape, p.box(8, -44, 26, 46), { k: 0.22, angle: 1.3, gap: 2.6 });
    for (const [x, y] of [[-30, -34], [0, -44], [30, -34]]) p.fill(p.oval(x, y, 3.2, 3.2), "gold", { line: 0.9 });
    p.fill(p.box(-24, -8, 48, 7), "gold", { line: 1 });
    for (const [x, s] of [[-14, "cloth"], [0, "glass"], [14, "cloth"]] as const) p.fill(p.oval(x, -4.5, 2.6, 2.4), s, { line: 0.7 });
};

const clouds = (p: Pen) => {
    const { r } = p;
    for (const [x, y, w] of [[-34, -14, 26], [30, -18, 28], [0, 0, 36]] as const) {
        const shape = p.blob(x + r.off(3), y - 8, w, w * 0.42, 9, 0.22);
        p.fill(shape, "snow", { line: 0.9, a: p.look.hatch ? 0.9 : 0.94 });
        p.shade(shape, p.oval(x + 4, y + 2, w * 0.9, w * 0.26), { k: 0.14, angle: 0.2, gap: 3 });
    }
};

const sun = (p: Pen) => {
    for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        const long = i % 2 ? 32 : 42;
        p.fill([turn(a - 0.14, 20), turn(a, long), turn(a + 0.14, 20)], i % 2 ? "fire" : "gold", { line: 0.8 });
    }
    p.fill(p.oval(0, -50, 20, 20), "gold", { line: 1.1 });
    for (const s of [-1, 1]) p.line(p.oval(s * 7, -53, 3, 2, Math.PI, Math.PI * 2), 1, { even: true });
    p.line(p.oval(0, -46, 7, 5, 0.3, Math.PI - 0.3), 1, { even: true });
    p.line([[0, -53], [-2, -46], [1, -46]], 0.8);
};

const moon = (p: Pen) => {
    const shape = [...p.oval(0, -40, 30, 30, -Math.PI * 0.42, -Math.PI * 1.58), ...p.oval(12, -40, 24, 25, -Math.PI * 1.6, -Math.PI * 0.4)];
    p.fill(shape, "gold", { line: 1.1 });
    star(p, 18, -52, 5);
    star(p, 26, -34, 4);
    star(p, 13, -30, 3);
};

const danger = (p: Pen) => {
    p.fill(p.oval(0, -26, 12, 13), "bone", { line: 1.1 });
    p.fill(p.box(-7, -16, 14, 8), "bone", { line: 1 });
    for (const s of [-1, 1]) p.fill(p.oval(s * 5, -26, 3.4, 3.8), "dark", { line: false });
    p.fill([[0, -21], [2, -17.6], [-2, -17.6]], "dark", { line: false });
    for (const x of [-3.4, 0, 3.4]) p.line([[x, -13], [x, -8.4]], 0.7, { even: true });
    for (const s of [-1, 1]) {
        const a: P = [-s * 20, -9];
        const b: P = [s * 20, 5];
        p.line([a, b], 4.6, { even: true });
        p.line([a, b], 2.8, { even: true, color: p.color("bone") });
        for (const [x, y] of [a, b]) for (const d of [-2, 2]) p.fill(p.oval(x, y + d, 2.6, 2.6), "bone", { line: 0.8 });
    }
};

const flag = (p: Pen) => {
    p.ground(2, 0, 10, 3, 0.26);
    p.line([[0, 1], [0, -52]], 2, { even: true });
    const cloth: P[] = [[1, -51], ...smooth([[12, -54], [22, -48], [34, -50]], false, 3), [28, -40], ...smooth([[33, -31], [20, -29], [10, -34]], false, 3), [1, -31]];
    p.fill(cloth, "cloth", { line: 1 });
};

export const SIGNS: Stamp[] = [
    { id: "compass", name: "Compass", group: "signs", size: 220, box: [-46, -108, 46, -4], main: ["cloth"], still: true, draw: compass },
    { id: "compass-rose", name: "Compass rose", group: "signs", size: 260, box: [-62, -112, 62, 12], main: ["cloth"], still: true, draw: rose },
    { id: "north", name: "North arrow", group: "signs", size: 110, box: [-28, -106, 28, -2], still: true, draw: arrow },
    { id: "ribbon", name: "Title ribbon", group: "signs", size: 620, box: [-104, -38, 104, 22], main: ["sand"], lying: true, still: true, draw: ribbon },
    { id: "scroll", name: "Scroll", group: "signs", size: 520, box: [-84, -74, 84, 12], main: ["sand"], lying: true, still: true, draw: scroll },
    { id: "cartouche", name: "Carved frame", group: "signs", size: 520, box: [-92, -80, 92, 16], main: ["wood"], lying: true, still: true, draw: cartouche },
    { id: "dot", name: "Town dot", group: "signs", size: 26, box: [-15, -27, 15, 3], main: ["dark"], still: true, draw: dot },
    { id: "star-dot", name: "Capital dot", group: "signs", size: 34, box: [-17, -31, 17, 3], main: ["dark"], still: true, draw: bigDot },
    { id: "square-dot", name: "Square mark", group: "signs", size: 26, box: [-13, -23, 13, 3], main: ["dark"], still: true, draw: square },
    { id: "pin", name: "Pin", group: "signs", size: 45, box: [-22, -62, 22, 6], main: ["cloth"], still: true, draw: pin },
    { id: "cross", name: "X marks the spot", group: "signs", size: 60, box: [-26, -46, 26, 6], main: ["cloth"], draw: cross },
    { id: "flag", name: "Flag", group: "signs", size: 45, box: [-10, -60, 40, 6], main: ["cloth"], draw: flag },
    { id: "shield", name: "Shield", group: "signs", size: 70, box: [-30, -66, 30, 6], main: ["cloth"], still: true, draw: shield },
    { id: "crown", name: "Crown", group: "signs", size: 60, box: [-38, -52, 38, 4], main: ["gold"], still: true, draw: crown },
    { id: "danger", name: "Danger", group: "signs", size: 55, box: [-28, -44, 28, 12], still: true, draw: danger },
    { id: "clouds", name: "Clouds", group: "signs", size: 170, box: [-70, -40, 70, 20], main: ["snow"], draw: clouds },
    { id: "sun", name: "Sun", group: "signs", size: 170, box: [-46, -96, 46, -4], main: ["gold"], still: true, draw: sun },
    { id: "moon", name: "Moon", group: "signs", size: 120, box: [-36, -76, 40, -4], main: ["gold"], still: true, draw: moon },
];
