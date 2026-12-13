// Machines, signals and outer space.

import { around, circle, cut, diamond, ellipse, fill, line, pair, poly, rect, rule, seg, svg, taper, turn } from "../draw.mjs";

const hex = (cx, cy, r) => poly(...Array.from({ length: 6 }, (_, i) => [cx + r * Math.cos((i * Math.PI) / 3), cy + r * Math.sin((i * Math.PI) / 3)]));
const bars = (list, step, w) => list.map((h, i) => rect((i - (list.length - 1) / 2) * step - w / 2, -h / 2, w, h)).flat();

const gear = (cx, cy, r, n) => {
    const at = (a, k) => [cx + k * Math.cos(a), cy + k * Math.sin(a)];
    const step = (2 * Math.PI) / n;
    return poly(...Array.from({ length: n }, (_, i) => [at((i - 0.3) * step, r * 0.78), at((i - 0.19) * step, r), at((i + 0.19) * step, r), at((i + 0.3) * step, r * 0.78)]).flat());
};

export default [
    ["atom", "Atom", line(1, ...[0, 60, 120].map((a) => turn(ellipse(0, 0, 11.5, 4.2), a))), fill(circle(0, 0, 2.1), pair(taper(17, 52, 0, 1.1)))],
    ["rocket", "Rocket",
        cut(turn(svg("M17 0C12-4.600 5-5.600-5-4.400C-7-2-7 2-5 4.400C5 5.600 12 4.600 17 0Z"), -12), turn(circle(6.4, 0, 1.9), -12)),
        fill(turn([...svg("M-1-4.800L-8-9.500C-10.500-8.500-9.500-6-6.600-3.400Z"), ...svg("M-1 4.800L-8 9.500C-10.500 8.500-9.500 6-6.600 3.400Z"), ...taper(-8.600, -22, 0, 4, 0.3), ...taper(-8.600, -15, -2.6, 1.6, 0.2), ...taper(-8.600, -15, 2.6, 1.6, 0.2)], -12), circle(-29, 8, 1), circle(-35, 4.6, 0.7), circle(24, 3, 0.9), circle(30, -6, 1.1))],
    ["circuit", "Circuit",
        line(1.1, seg(-58, 0, -30, 0), svg("M-30 0L-24-5H-13M-36 0L-30 5H-16M-24 0H-8.600"), seg(58, 0, 30, 0), svg("M30 0L24 5H13M36 0L30-5H16M24 0H8.600")),
        line(1.3, rect(-7, -7, 14, 14)), fill(rect(-3, -3, 6, 6), ...[[-11.4, -5], [-14.4, 5], [11.4, 5], [14.4, -5]].map(([x, y]) => circle(x, y, 1.6)), pair(circle(59, 0, 1.6)))],
    ["pulse", "Heartbeat", line(1.3, svg("M-56 0H-20L-16-3.500L-12.500 0H-8L-4.500 3L0-11L5 9L8.500-2.500L11 0H18L22-3L25.500 0H56"))],
    ["sound-wave", "Sound wave", fill(bars([1.4, 1.4, 3, 5, 3, 7, 11, 6, 13, 17, 9, 15, 20, 15, 9, 17, 13, 6, 11, 7, 3, 5, 3, 1.4, 1.4], 4, 1.3))],
    ["hexagons", "Hexagons", line(1.2, hex(0, 0, 7), hex(-15.4, 0, 5.2), hex(15.4, 0, 5.2)), fill(hex(0, 0, 3.2), pair(hex(26.4, 0, 2.6)), pair(hex(33.6, 0, 1.6)))],
    ["crosshair", "Crosshair", line(1.1, circle(0, 0, 7)), fill(around(4, rect(-0.6, -11.6, 1.2, 7.2)), circle(0, 0, 1.1), pair(taper(17, 54, 0, 1.1)))],
    ["scanner", "Scanner", line(1.4, pair(svg("M9-7H15V-1M15 1V7H9"))), fill(diamond(0, 0, 3.6), pair(rule(6.8, 0, 2.4, 1.2)), ...[22, 27, 32, 37].map((x, i) => pair(rule(x, 0, 3.2 - i * 0.6, 1.2))))],
    ["binary", "Data stream", fill(...Array.from("1011001110100101").flatMap((b, i) => { const x = (i - 7.5) * 6; return b === "1" ? [rect(x - 0.8, -3.6, 1.6, 7.2)] : []; })), cut(...Array.from("1011001110100101").flatMap((b, i) => { const x = (i - 7.5) * 6; return b === "0" ? [ellipse(x, 0, 2.2, 3.6), ellipse(x, 0, 0.9, 2.3)] : []; }))],
    ["prompt", "Prompt", line(1.6, svg("M-8-5L-2 0L-8 5")), fill(rect(1.4, 3.6, 8, 1.8))],
    ["code", "Code", line(1.5, pair(svg("M9.600-5.500L15.400 0L9.600 5.500")), seg(3, -7, -3, 7))],
    ["braces", "Braces", line(1.3, pair(svg("M4-8C6.500-8 6.500-6.500 6.500-4.500C6.500-2 7-.6 9.200 0C7 .6 6.500 2 6.500 4.500C6.500 6.500 6.500 8 4 8"))), fill(circle(0, 0, 1.3), pair(taper(15, 46, 0, 1)))],
    ["redacted", "Redacted", fill(rect(-44, -3, 22, 6), rect(-19, -3, 34, 6), rect(18, -3, 12, 6), rect(33, -3, 11, 6))],
    ["glitch", "Glitch", fill(rect(-46, -0.7, 26, 1.4), rect(-23, -4, 20, 1.4), rect(-8, 2.4, 14, 1.4), rect(-12, -0.7, 22, 1.4), rect(6, -3.4, 16, 1.4), rect(18, -0.7, 28, 1.4), rect(24, 3, 9, 1.4), rect(-38, 2.8, 8, 1.4))],
    ["gears", "Gears", cut(gear(0, 0, 8.6, 10), circle(0, 0, 3)), cut(turn(gear(-13.4, 2.6, 5.6, 8), 12, -13.4, 2.6), circle(-13.4, 2.6, 2)), cut(turn(gear(13.4, 2.6, 5.6, 8), 12, 13.4, 2.6), circle(13.4, 2.6, 2)), fill(pair(taper(22, 52, 2.6, 1.1)))],
    ["flying-saucer", "Flying saucer",
        cut(svg("M-13 0C-13-2.600-8-3.800-5.600-4C-5-8-2.600-9.600 0-9.600C2.600-9.600 5-8 5.600-4C8-3.800 13-2.600 13 0C13 2.600 6 4 0 4C-6 4-13 2.600-13 0Z"), svg("M-4.300-4.100C-3.800-7 -2-8.400 0-8.400C2-8.400 3.800-7 4.300-4.100C2-3.600-2-3.600-4.300-4.100Z"), circle(-7.6, 0.2, 1), circle(0, 1.2, 1), circle(7.6, 0.2, 1)),
        fill(poly([-3.4, 5.4], [-4.2, 5.4], [-7.6, 12], [-6.2, 12]), rect(-0.5, 5.6, 1, 6.4), poly([3.4, 5.4], [4.2, 5.4], [7.6, 12], [6.2, 12]), pair(circle(21, -5, 0.9)), pair(circle(28, 2, 1.2)), pair(circle(36, -3, 0.7)))],
    ["dna", "Double helix",
        line(1.4, svg("M-45 0C-39-7-36-7-30 0S-21 7-15 0S-6-7 0 0S9 7 15 0S24-7 30 0S39 7 45 0")), line(0.8, svg("M-45 0C-39 7-36 7-30 0S-21-7-15 0S-6 7 0 0S9-7 15 0S24 7 30 0S39-7 45 0"), ...[-37.5, -22.5, -7.5, 7.5, 22.5, 37.5].flatMap((x) => [seg(x, -4.4, x, 4.4), seg(x - 3.4, -3, x - 3.4, 3), seg(x + 3.4, -3, x + 3.4, 3)]))],
    ["satellite", "Satellite",
        cut(turn(rect(-3, -3, 6, 6), -20), turn(circle(0, 0, 1.3), -20)), fill(...[1, -1].flatMap((s) => [turn(rect(s > 0 ? 3 : -5.6, -0.6, 2.6, 1.2), -20), ...[0, 1, 2].map((i) => turn(rect(s > 0 ? 5.6 + i * 3.8 : -9 - i * 3.8, -3.4, 3.4, 6.8), -20))])),
        line(0.9, svg("M-1 7.500A6 6 0 0 1-6.500 4.500M-1.600 10.500A9.500 9.500 0 0 1-9.500 6")), fill(pair(circle(28, 0, 0.9)), pair(circle(34, 0, 0.9)), pair(circle(40, 0, 0.9)))],
];
