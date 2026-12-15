/// Fields, mills, bridges and the sea with its ships and monsters.

import { lerp, smooth, type P, type Pen, type Stuff } from "../pen";
import { boat, house, tower } from "./buildings";
import type { Stamp } from "./stamp";

const farmland = (p: Pen) => {
    const { r } = p;
    // Plots seen from above, each ploughed its own way.
    const xs = [-52, -18 + r.off(6), 16 + r.off(6), 52];
    const ys = [-34, -14 + r.off(4), 6];
    const at = (i: number, j: number): P => [xs[i] + ys[j] * 0.18 + r.off(1.2), ys[j] + xs[i] * 0.04];
    const grid = xs.map((_, i) => ys.map((__, j) => at(i, j)));
    const crops: Stuff[] = ["gold", "leaf", "earth", "thatch", "leafDark", "sand"];
    for (let i = 0; i < 3; i++)
        for (let j = 0; j < 2; j++) {
            const plot = [grid[i][j], grid[i + 1][j], grid[i + 1][j + 1], grid[i][j + 1]];
            p.fill(plot, crops[(i * 2 + j + r.int(0, 5)) % crops.length], { line: 0.9, a: p.look.hatch ? 0.5 : 0.82 });
            if (!p.sees(2.6)) continue;
            const across = r.chance(0.5);
            const n = across ? 6 : 8;
            for (let k = 1; k < n; k++) {
                const t = k / n;
                const a: P = across ? [lerp(plot[0][0], plot[3][0], t), lerp(plot[0][1], plot[3][1], t)] : [lerp(plot[0][0], plot[1][0], t), lerp(plot[0][1], plot[1][1], t)];
                const b: P = across ? [lerp(plot[1][0], plot[2][0], t), lerp(plot[1][1], plot[2][1], t)] : [lerp(plot[3][0], plot[2][0], t), lerp(plot[3][1], plot[2][1], t)];
                p.line([a, b], 0.5, { a: 0.45 });
            }
        }
};

const windmill = (p: Pen) => {
    p.ground(6, 0, 28, 6, 0.28);
    const body: P[] = [[-15, 1], [-9.5, -48], [9.5, -48], [15, 1]];
    p.fill(body, "wall", { line: 1 });
    p.shade(body, [[2, -50], [4, 3], [18, 3], [14, -50]], { k: 0.28, angle: 1.5, gap: 2.8 });
    p.fill([[-12, -47], ...smooth([[-9, -57], [0, -64], [9, -57]], false, 4), [12, -47]], "roof", { line: 1 });
    p.fill([[-4, 1], [-4, -12], [4, -12], [4, 1]], "dark", { line: 0.7 });
    p.fill(p.box(-2, -34, 4, 6), "dark", { line: 0.6 });
    const turn = p.r.in(0.3, 1.1);
    for (let i = 0; i < 4; i++) {
        p.c.save();
        p.c.translate(0, -52);
        p.c.rotate(turn + (i * Math.PI) / 2);
        p.line([[0, 0], [0, -36]], 1.6, { even: true });
        p.fill([[1, -8], [1, -36], [10, -36], [8, -8]], "sail", { line: 0.8 });
        if (p.sees(3)) for (const y of [-15, -22, -29]) p.line([[1, y], [9, y]], 0.5, { a: 0.6 });
        p.c.restore();
    }
    p.fill(p.oval(0, -52, 2.6, 2.6), "wood", { line: 0.8 });
};

const watermill = (p: Pen) => {
    p.ground(2, 0, 40, 7, 0.26);
    house(p, -6, 0, 54, 46, "thatch");
    p.line(p.oval(27, -13, 15, 16), 3.4, { closed: true, even: true });
    p.line(p.oval(27, -13, 15, 16), 1.9, { closed: true, even: true, color: p.color("wood") });
    for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + 0.2;
        p.line([[27, -13], [27 + Math.cos(a) * 16.5, -13 + Math.sin(a) * 17.5]], 1.3, { even: true });
    }
    p.fill(p.oval(27, -13, 2.4, 2.4), "wood", { line: 0.8 });
    for (let i = 0; i < 4; i++) p.line([[10 + i * 8, 5 + (i % 2)], [15 + i * 8, 3.6 + (i % 2)], [20 + i * 8, 5 + (i % 2)]], 0.8, { color: p.look.hatch ? undefined : p.color("water") });
};

const farm = (p: Pen) => {
    p.ground(5, -4, 52, 11, 0.26);
    house(p, 18, -10, -46, 36, "roof", "cloth");
    tower(p, { x: -14, y: -11, w: 13, h: 32, cap: "dome", roof: "stone", stuff: "wall", windows: 0 });
    for (let i = 0; i < 8; i++) p.line([[-46 + i * 7, 5], [-46 + i * 7, -3]], 1.1, { even: true });
    p.line([[-47, 2], [4, 2]], 0.8);
    p.line([[-47, -1], [4, -1]], 0.8);
    for (const [x, y] of [[20, 4], [32, 2]]) {
        p.fill([[x - 6, y], ...p.oval(x, y - 5, 6, 6, Math.PI, Math.PI * 2), [x + 6, y]], "gold", { line: 0.9 });
        if (p.sees(3)) p.line(p.oval(x, y - 4, 3, 3), 0.5, { a: 0.6 });
    }
};

const bridge = (p: Pen) => {
    const deck = smooth([[-52, -10], [-24, -21], [0, -24], [24, -21], [52, -10]], false, 6);
    const under = deck.map(([x, y]): P => [x, y + 9]);
    const arches: P[] = [];
    for (const x of [26, 0, -26]) arches.push([x + 10, 5], ...p.oval(x, -1, 10, 10, 0, -Math.PI), [x - 10, 5]);
    const shape: P[] = [...deck, [52, 5], ...arches, [-52, 5]];
    p.fill(shape, "stone", { line: 1 });
    p.shade(shape, under.concat([[52, 8], [-52, 8]]), { k: 0.2, angle: 1.5, gap: 3.2 });
    p.line(deck.map(([x, y]): P => [x, y + 4.4]), 0.8);
    if (p.sees(3)) {
        for (const x of [26, 0, -26])
            for (let i = 1; i < 6; i++) {
                const a = Math.PI * (1 + i / 6);
                p.line([[x + Math.cos(a) * 10, -1 + Math.sin(a) * 10], [x + Math.cos(a) * 13.6, -1 + Math.sin(a) * 13.6]], 0.5, { a: 0.7 });
            }
    }
};

const woodBridge = (p: Pen) => {
    const way = smooth([[-46, -9], [0, -15], [46, -9]], false, 8);
    for (const [x, y] of way.filter((_, i) => i % 4 === 2)) p.line([[x, y], [x, 6]], 2, { even: true });
    p.fill([...way, ...[...way].reverse().map(([x, y]): P => [x, y + 5])], "wood", { line: 1 });
    if (p.sees(3)) for (const [x, y] of way) p.line([[x, y], [x, y + 5]], 0.5, { a: 0.7 });
    p.line(way.map(([x, y]): P => [x, y - 8]), 0.9);
    for (const [x, y] of way.filter((_, i) => i % 3 === 0)) p.line([[x, y], [x, y - 9]], 1, { even: true });
};

const lighthouse = (p: Pen) => {
    p.ground(6, 1, 30, 6, 0.26);
    p.fill([[-26, 4], [-22, -6], [-8, -10], [12, -9], [24, -4], [28, 4]], "stone", { line: 1 });
    const at = (k: number) => 11 - k * 4;
    const body: P[] = [[-at(0), -8], [-at(1), -66], [at(1), -66], [at(0), -8]];
    p.fill(body, "wall", { line: 1 });
    for (const k of [0.12, 0.46, 0.8]) {
        const y0 = -8 - k * 58;
        const y1 = y0 - 11;
        p.fill([[-at(k), y0], [-at(k + 0.19), y1], [at(k + 0.19), y1], [at(k), y0]], "roof", { line: 0.6 });
    }
    p.shade(body, [[2, -68], [3, -6], [14, -6], [10, -68]], { k: 0.28, angle: 1.5, gap: 2.4 });
    p.fill(p.box(-10, -69, 20, 3.4), "stone", { line: 0.9 });
    p.fill(p.box(-5.5, -79, 11, 10), "fire", { line: 0.9 });
    p.fill([[-8, -79], [0, -89], [8, -79]], "roofDark", { line: 1 });
    if (p.sees(2)) for (const s of [-1, 1]) for (const k of [-0.3, 0, 0.3]) p.line([[s * 11, -74 + k * 12], [s * 24, -74 + k * 34]], 0.7, { a: 0.6, color: p.look.hatch ? undefined : "#ffe9a8" });
};

/** The waves that lap a hull. */
const wash = (p: Pen, x0: number, x1: number, y: number) => {
    const color = p.look.hatch ? undefined : "#ffffff";
    for (let i = 0; i < 5; i++) {
        const x = lerp(x0, x1, (i + p.r.in(0, 0.6)) / 5);
        const d = p.r.in(0, 4);
        p.line(smooth([[x, y + d], [x + 4, y + d - 1.6], [x + 8, y + d], [x + 12, y + d - 1.2]], false, 3), 0.8, { a: 0.6, color });
    }
};

const sail = (p: Pen, x: number, y: number, w: number, h: number, stuff: Stuff = "sail") => {
    const shape = [...smooth([[x - w / 2, y - h], [x, y - h + 1.5], [x + w / 2, y - h]], false, 3), ...smooth([[x + w * 0.62, y - h * 0.5], [x + w / 2, y]], false, 3), ...smooth([[x + w * 0.1, y - h * 0.14], [x - w / 2, y]], false, 3), ...smooth([[x - w * 0.36, y - h * 0.5]], false, 1)] as P[];
    p.fill(shape, stuff, { line: 1 });
    p.shade(shape, p.box(x + w * 0.16, y - h, w, h), { k: 0.18, angle: 1.4, gap: 2.8 });
};

const galleon = (p: Pen) => {
    const { r } = p;
    const mast = (x: number, h: number) => p.line([[x, -14], [x, -h]], 1.8, { even: true });
    mast(-22, 66);
    mast(2, 80);
    mast(24, 62);
    sail(p, -22, -22, 21, 21);
    sail(p, -22, -45, 15, 15);
    sail(p, 2, -21, 25, 26);
    sail(p, 2, -49, 18, 19);
    sail(p, 24, -23, 19, 19);
    sail(p, 24, -44, 13, 13);
    p.line([[38, -14], [58, -27]], 1.4, { even: true });
    p.fill([[28, -56], [55, -25], [34, -20]], "sail", { line: 0.9 });
    for (const [x, y] of [[-22, -66], [2, -80], [24, -62]]) {
        p.fill(smooth([[x, y], [x - 6, y + 0.6], [x - 12, y + 3.4], [x - 6, y + 4.4], [x, y + 5]], false, 2), "cloth", { line: 0.6 });
    }
    const hull = [...smooth([[-44, -27], [-34, -26], [-30, -16], [0, -13], [30, -16], [42, -18]], false, 4), ...smooth([[36, -4], [22, 3], [-26, 3], [-38, -6], [-44, -27]], false, 4)] as P[];
    p.fill(hull, "wood", { line: 1.1 });
    p.shade(hull, [[-46, -6], [46, -10], [46, 8], [-46, 8]], { k: 0.26, angle: 0.4, gap: 3 });
    p.line(smooth([[-40, -15], [0, -8], [38, -12]], false, 5), 0.8);
    if (p.sees(3)) for (let i = 0; i < 6; i++) p.fill(p.box(-28 + i * 9.4, -5.6 + Math.abs(i - 2.5) * -0.5, 3, 3), "dark", { line: 0.4 });
    wash(p, -46, 34, 5 + r.off(1));
};

const longship = (p: Pen) => {
    p.line([[0, -8], [0, -60]], 1.8, { even: true });
    const cloth = [...smooth([[-22, -56], [0, -58], [22, -56]], false, 3), ...smooth([[26, -38], [20, -19], [0, -23], [-20, -19], [-18, -38]], false, 3)] as P[];
    p.fill(cloth, "sail", { line: 1 });
    for (const x of [-14, 0.5, 15]) p.fill([[x - 3.6, -57], [x + 3.6, -57], [x + 4, -22], [x - 3, -22]], "cloth", { line: 0.5, a: 0.92 });
    const hull = [...smooth([[-44, -30], [-38, -12], [-14, -7], [14, -7], [38, -12], [44, -32]], false, 5), ...smooth([[42, -8], [18, 3], [-20, 3], [-42, -8]], false, 5)] as P[];
    p.fill(hull, "wood", { line: 1.1 });
    p.line(smooth([[44, -32], [50, -37], [54, -33], [50, -31]], false, 4), 1.6);
    p.line(smooth([[-44, -30], [-49, -34], [-52, -29]], false, 4), 1.4);
    if (p.sees(3)) for (let i = 0; i < 7; i++) p.fill(p.oval(-26 + i * 8.6, -6.4, 3.4, 3.4), i % 2 ? "cloth" : "gold", { line: 0.7 });
    wash(p, -46, 34, 5);
};

const sailboat = (p: Pen) => {
    boat(p, 0, 0, 60);
    p.fill([[-2, -54], [-24, -12], [-2, -12]], "sail", { line: 0.9 });
    wash(p, -32, 20, 4);
};

const serpent = (p: Pen) => {
    const hump = (x: number, w: number, h: number) => {
        const out = smooth([[x - w, 1], [x - w * 0.7, -h * 0.8], [x, -h], [x + w * 0.7, -h * 0.8], [x + w, 1]], false, 5);
        const inner = smooth([[x + w * 0.5, 1], [x + w * 0.34, -h * 0.44], [x, -h * 0.58], [x - w * 0.34, -h * 0.44], [x - w * 0.5, 1]], false, 5);
        const shape = [...out, ...inner];
        for (let i = 2; i < out.length - 2 && p.sees(3); i += 2) p.fill([[out[i][0] - 2, out[i][1] + 1], [out[i][0] + 1, out[i][1] - 5], [out[i][0] + 2.4, out[i][1] + 1]], "leafDark", { line: 0.7 });
        p.fill(shape, "leaf", { line: 1.1 });
        p.shade(shape, [[x + w * 0.2, -h - 2], [x + w * 0.2, 3], [x + w * 1.2, 3], [x + w * 1.2, -h]], { k: 0.3, angle: 1.1, gap: 2.6 });
    };
    hump(34, 12, 17);
    hump(8, 15, 25);
    const neck = [...smooth([[-30, 1], [-33, -22], [-26, -40], [-34, -50], [-46, -48]], false, 5), ...smooth([[-50, -44], [-56, -39], [-44, -37], [-36, -40], [-38, -30], [-44, -18], [-44, 1]], false, 4)] as P[];
    for (const [x, y] of [[-30, -18], [-27, -28], [-25, -38], [-30, -48]]) p.fill([[x - 1, y + 3], [x + 6, y - 3], [x + 1, y - 3]], "leafDark", { line: 0.7 });
    p.fill(neck, "leaf", { line: 1.1 });
    p.fill(p.oval(-44, -44.5, 1.5, 1.5), "dark", { line: false });
    p.line(smooth([[-55, -39.6], [-60, -38], [-63, -40]], false, 3), 0.8);
    p.fill([[50, 1], [54, -12], [62, -18], [58, -8], [64, -4], [56, 1]], "leaf", { line: 1 });
    wash(p, -50, 48, 3);
};

const kraken = (p: Pen) => {
    const { r } = p;
    const arm = (x: number, lean: number, h: number, w: number) => {
        const way = smooth([[x, 2], [x + lean * 0.2, -h * 0.5], [x + lean, -h], [x + lean * 1.5, -h * 0.94], [x + lean * 1.42, -h * 0.74]], false, 5);
        const half = (i: number) => (w / 2) * (1 - (i / way.length) * 0.8);
        const shape = [...way.map(([a, b], i): P => [a - half(i), b]), ...[...way].reverse().map(([a, b], i): P => [a + half(way.length - i), b])];
        p.fill(shape, "cloth", { line: 1 });
        p.shade(shape, shape.map(([a, b]): P => [a + w * 0.4, b]), { k: 0.24, gap: 2.4 });
        if (p.sees(3)) for (let i = 3; i < way.length - 4; i += 2) p.fill(p.oval(way[i][0] - half(i) * 0.3, way[i][1], half(i) * 0.36, half(i) * 0.36), "skin", { line: 0.4 });
    };
    arm(-34, -8 + r.off(3), 30, 8);
    arm(34, 9 + r.off(3), 32, 8);
    const head = smooth([[-17, 2], [-18, -18], [-13, -40], [0, -54], [13, -40], [18, -18], [17, 2]], false, 5);
    p.fill(head, "cloth", { line: 1.1 });
    p.shade(head, p.oval(14, -16, 14, 32), { k: 0.28, gap: 3 });
    p.shine(head, p.oval(-7, -36, 3, 8), 0.3);
    for (const s of [-1, 1]) {
        p.fill(p.oval(s * 8, -12, 4.4, 4), "fire", { line: 0.9 });
        p.fill(p.oval(s * 8, -12, 1.2, 3.2), "dark", { line: false });
    }
    arm(-23, -7, 44, 9);
    arm(24, 7, 42, 9);
    wash(p, -46, 38, 4);
};

const whale = (p: Pen) => {
    const body = [...smooth([[-40, 0], [-42, -14], [-28, -24], [-4, -24], [20, -12], [34, -10]], false, 5), ...smooth([[44, -24], [54, -28], [50, -16], [56, -8], [44, -8], [34, 0]], false, 3)] as P[];
    p.fill(body, "roofDark", { line: 1.1 });
    p.shade(body, [[-42, -6], [40, -6], [40, 4], [-42, 4]], { k: 0.2, angle: 0.3, gap: 2.8 });
    p.fill(p.oval(-30, -10, 1.6, 1.6), "dark", { line: false });
    p.line(smooth([[-41, -5], [-30, -3], [-22, -6]], false, 3), 0.8);
    const color = p.look.hatch ? undefined : "#ffffff";
    for (const s of [-1, 0, 1]) p.line(smooth([[-20, -25], [-20 + s * 4, -38], [-20 + s * 11, -42 + Math.abs(s) * 6]], false, 4), 1.2, { color });
    wash(p, -46, 34, 3);
};

const waves = (p: Pen) => {
    const { r } = p;
    const color = p.look.hatch ? undefined : "#ffffff";
    for (const [x, y] of [[-30, -14], [8, -18], [-12, -4], [26, -5], [-34, 4], [6, 6]]) {
        const a = x + r.off(5);
        const b = y + r.off(2);
        p.line(smooth([[a - 12, b], [a - 7, b - 4], [a - 1, b - 1], [a + 3, b], [a + 8, b - 4], [a + 14, b - 0.6]], false, 4), 1.1, { a: 0.75, color });
    }
};

const whirlpool = (p: Pen) => {
    const color = p.look.hatch ? undefined : "#ffffff";
    if (!p.look.hatch) p.fill(p.oval(0, -8, 30, 13), "water", { line: false, a: 0.6 });
    for (let arm = 0; arm < 3; arm++) {
        const way: P[] = [];
        for (let i = 0; i <= 34; i++) {
            const k = i / 34;
            const a = arm * 2.094 + k * 7.4;
            way.push([Math.cos(a) * 42 * (1 - k * 0.94), -8 + Math.sin(a) * 18 * (1 - k * 0.94)]);
        }
        p.line(way, 1.3, { a: 0.85, color });
    }
    p.fill(p.oval(0, -8, 4, 2), "dark", { line: false, a: 0.7 });
};

const reef = (p: Pen) => {
    const { r } = p;
    for (const [x, y, w, h] of [[-22, -8, 9, 15], [4, -11, 12, 22], [24, -5, 8, 12], [-6, 1, 7, 9]] as const) {
        const shape: P[] = [[x - w, y], ...p.jag([x - w * 0.7, y - h * 0.5], [x + r.off(3), y - h], 0.16, 2), ...p.jag([x, y - h], [x + w, y], 0.16, 2)];
        p.fill(shape, "stoneDark", { line: 1 });
        p.shade(shape, [[x, y - h], [x + 2, y], [x + w * 1.2, y], [x + w, y - h]], { k: 0.32, gap: 2.6 });
        p.line(p.oval(x, y + 0.6, w * 1.3, 3, 0.1, 3), 0.9, { a: 0.8, color: p.look.hatch ? undefined : "#ffffff" });
    }
};

const iceberg = (p: Pen) => {
    const { r } = p;
    const top: P = [-6 + r.off(5), -56];
    const shape: P[] = [[-36, 0], [-30, -20], [-20, -26], top, [6, -40], [16, -44], [24, -22], [38, 0]];
    p.fill(shape, "snow", { line: 1.1 });
    p.shade(shape, [top, [2, -30], [8, 0], [40, 0], [40, -50], [6, -40]], { k: 0.2, angle: 1.2, gap: 3.2 });
    p.line([top, [2, -30], [8, 0]], 0.8, { a: 0.7 });
    p.line([[-20, -26], [-12, -14], [-18, 0]], 0.7, { a: 0.6 });
    p.line([[16, -44], [18, -22], [26, -8]], 0.7, { a: 0.6 });
    wash(p, -40, 34, 3);
};

const wreck = (p: Pen) => {
    p.c.save();
    p.c.rotate(-0.2);
    p.line([[-4, -10], [-10, -50]], 1.8, { even: true });
    p.line([[-20, -38], [4, -42]], 1.3, { even: true });
    p.fill([[-18, -38], [-10, -39], [-13, -26], [-16, -30], [-19, -22]], "sail", { line: 0.8 });
    const hull = [...p.jag([-40, -18], [34, -16], 0.06, 4), ...smooth([[40, -26], [34, -2], [10, 6], [-28, 6], [-40, -18]], false, 4)] as P[];
    p.fill(hull, "wood", { line: 1.1 });
    p.shade(hull, [[-42, -2], [42, -8], [42, 10], [-42, 10]], { k: 0.3, angle: 0.4, gap: 3 });
    p.fill(p.jag([-14, -8], [6, -8], 0.2, 2).concat(p.jag([6, -2], [-12, -1], 0.2, 2)), "dark", { line: 0.8 });
    p.c.restore();
    wash(p, -46, 34, 5);
};

const anchor = (p: Pen) => {
    p.line([[0, -2], [0, -44]], 4.4, { even: true });
    p.line([[-11, -36], [11, -36]], 3.8, { even: true });
    p.line(p.oval(0, -50, 5, 5), 2.6, { closed: true, even: true });
    p.line(p.oval(0, -22, 22, 21, 0.3, Math.PI - 0.3), 4, { even: true });
    for (const s of [-1, 1]) p.fill([[s * 25, -24], [s * 24, -12], [s * 14, -15]], p.look.line, { line: false });
};

export const FIELDS: Stamp[] = [
    { id: "farmland", name: "Farmland", group: "fields", size: 130, box: [-64, -44, 62, 14], lying: true, main: ["gold", "thatch"], draw: farmland },
    { id: "farm", name: "Farm", group: "fields", size: 90, box: [-52, -62, 60, 12], main: ["roof"], draw: farm },
    { id: "windmill", name: "Windmill", group: "fields", size: 65, box: [-42, -94, 42, 8], main: ["roof"], draw: windmill },
    { id: "watermill", name: "Watermill", group: "fields", size: 75, box: [-40, -54, 48, 12], main: ["thatch"], draw: watermill },
    { id: "bridge", name: "Stone bridge", group: "fields", size: 70, box: [-58, -30, 58, 10], main: ["stone"], draw: bridge },
    { id: "wood-bridge", name: "Wooden bridge", group: "fields", size: 65, box: [-52, -30, 52, 10], main: ["wood"], draw: woodBridge },
];

export const SEA: Stamp[] = [
    { id: "galleon", name: "Galleon", group: "sea", size: 110, box: [-54, -88, 64, 14], main: ["sail"], wet: true, draw: galleon },
    { id: "longship", name: "Longship", group: "sea", size: 95, box: [-58, -66, 60, 14], main: ["cloth"], wet: true, draw: longship },
    { id: "sailboat", name: "Sailing boat", group: "sea", size: 60, box: [-38, -64, 38, 12], main: ["sail"], wet: true, draw: sailboat },
    { id: "wreck", name: "Shipwreck", group: "sea", size: 90, box: [-56, -58, 50, 18], main: ["wood"], wet: true, draw: wreck },
    { id: "serpent", name: "Sea serpent", group: "sea", size: 120, box: [-68, -62, 70, 12], main: ["leaf"], wet: true, draw: serpent },
    { id: "kraken", name: "Kraken", group: "sea", size: 110, box: [-60, -62, 62, 12], main: ["cloth"], wet: true, draw: kraken },
    { id: "whale", name: "Whale", group: "sea", size: 95, box: [-52, -50, 62, 12], main: ["roofDark"], wet: true, draw: whale },
    { id: "lighthouse", name: "Lighthouse", group: "sea", size: 70, box: [-34, -96, 40, 12], main: ["roof"], draw: lighthouse },
    { id: "waves", name: "Waves", group: "sea", size: 95, box: [-56, -28, 48, 14], lying: true, wet: true, draw: waves },
    { id: "whirlpool", name: "Whirlpool", group: "sea", size: 95, box: [-48, -32, 48, 16], lying: true, wet: true, draw: whirlpool },
    { id: "reef", name: "Reef", group: "sea", size: 70, box: [-40, -40, 40, 10], wet: true, main: ["stoneDark"], draw: reef },
    { id: "iceberg", name: "Iceberg", group: "sea", size: 80, box: [-46, -62, 48, 12], wet: true, main: ["snow"], draw: iceberg },
    { id: "anchor", name: "Anchor", group: "sea", size: 45, box: [-32, -60, 32, 6], still: true, draw: anchor },
];
