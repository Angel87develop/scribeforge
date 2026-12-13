// Pen flourishes.

import { brush, circle, coil, cut, diamond, drop, fill, leaf, pair, stroke, svg } from "../draw.mjs";

const both = (...args) => pair(stroke(...args));

/** A lying eight drawn with a broad nib. */
const loop = (rx, ry) =>
    brush(Array.from({ length: 41 }, (_, i) => {
        const a = (i / 40) * 2 * Math.PI + Math.PI / 2;
        return [rx * Math.cos(a), ry * Math.sin(2 * a), 0.9 + 1.3 * Math.abs(Math.cos(a)) * Math.abs(Math.sin(a)) * 2];
    }));

export default [
    ["swash", "Pen stroke", fill(stroke(-54, 1, -32, 0.3, [[30, 44, 2.6], [24, 12, 1.4], [24, -12, 2.6], [30, -44, 0.3]]))],
    ["scrolls", "Scrolls",
        fill(both(5, 2.5, -20, 0.5, [[26, 32, 2.2], [16, -18, 1.6], ...coil(5.6, 1.35, -1, 1.5, 0.9)]), circle(0, 0.5, 1.9))],
    ["volutes", "Facing volutes",
        fill(both(60, 1.5, 190, 0.3, [[26, -22, 1.6], [18, 24, 2.2], ...coil(5.4, 1.4, 1, 1.9, 0.8)]), diamond(0, 0, 2.4, 4.4))],
    ["infinity", "Endless loop", fill(loop(13, 5.4), both(17, 0, 0, 0.3, [[14, -14, 1.7], [16, 14, 1], [10, 6, 0.2]]))],
    ["garland", "Garland",
        fill(both(0, 4.6, 0, 1.7, [[24, -22, 1.3], [17, -30, 0.9], ...coil(2.6, 0.95, 1, 1, 0.8, 0.5)]), circle(0, 9, 1.5), pair(circle(13, 6, 1)), pair(circle(24, 2.6, 0.8)))],
    ["crest", "Crest",
        fill(both(1.2, 6, 0, 0.4, [[20, -40, 2.2], [18, 60, 1.4], [16, -10, 0.3]]), both(1.4, 4, -70, 0.4, [[8, 30, 1.8], ...coil(3.4, 1.2, 1, 1.6, 0.8)]), drop(0, 1.5, 1.8, 8))],
    ["wings", "Wings",
        fill(...[[46, -3, 2.6], [40, -8, 2.6], [32, -12, 2.5], [23, -14.5, 2.3]].map(([x, y, w], i) => pair(brush([[3.6, 3 - i * 0.6, 0.4], [x * 0.45, 3 + y * 0.35 - i * 0.4, w], [x * 0.8, y * 0.85 + 0.6, w * 0.6], [x, y, 0.15]]))), drop(0, 4, 2.2, 8))],
    ["curls", "Curls",
        fill(both(1.5, 0, 0, 0.8, [[14, 0, 1.2], [10, 40, 1.8], ...coil(4.4, 1.1, 1, 1.7, 0.8)]), both(22, 0, -4, 0.3, [[12, -14, 1.7], ...coil(4.2, 1.1, -1, 1.7, 0.8)]), diamond(0, 0, 2.2))],
    ["ribbon", "Ribbon", fill(stroke(-58, 0, -30, 0.2, [[24, 62, 2.2], [24, -62, 2.2], [24, 62, 2.2], [24, -62, 2.2], [24, 34, 0.2]]))],
    ["pendant", "Pendant",
        fill(both(0, -4, 10, 1.4, [[20, -14, 1.8], [20, -20, 1.2], [14, 30, 0.3]]), both(1, -2, 60, 0.3, [[10, -70, 1.6], ...coil(2.8, 1, -1, 1.4, 0.7)]), drop(0, 7, 2, 8), circle(0, -5.6, 1.4))],
    ["paisley", "Paisley",
        cut(pair(svg("M5 4.500C5-1 10-5.500 16-5.500C22-5.500 24-1 21 1.500C18.500 3.600 15.500 2 16.500-.5C12.500-.5 8 1 5 4.500Z"))), fill(both(24, 1.6, 10, 0.3, [[14, -20, 1.5], [18, 20, 0.2]]), circle(0, 2.6, 1.5))],
    ["fan", "Fan",
        fill(...[-60, -30, 0, 30, 60].map((a) => leaf(0, 5, a === 0 ? 14 : 12.5 - Math.abs(a) / 15, 3.4, a - 90)), both(3, 5.5, -2, 1, [[18, 14, 1.5], [12, -60, 1.1], ...coil(2.6, 0.9, -1, 1.1, 0.7)]), circle(0, 6, 1.5))],
];
