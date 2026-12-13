// Leaves, branches and flowers.

import { around, at, brush, circle, cut, ellipse, fill, leaf, leaves, line, move, pair, pen, petal, rule, scale, stroke, svg, taper, turn } from "../draw.mjs";

/** A branch to the right and its mirror image. */
const spray = (stem, n, len, w, angle, opts) => pair([...brush(stem), ...leaves(stem, n, len, w, angle, opts)]);

/** An open rose seen from above, in lines. */
export const rose = (k = 1) =>
    scale([
        ...svg("M-.6 .6C-1.800 .2-1.600-1.800 .2-1.900C2.300-2 3 .4 1.700 1.900C.1 3.700-3.300 3-3.800 .3C-4.400-3-1.200-5 1.600-4.400"),
        ...svg("M-3.600 1.600C-5.800 1.800-7 .2-6.600-2C-6-5.200-3.400-7 0-6.600C1-6.500 2-6 2.600-5.200"),
        ...svg("M2.600-5.200C5.200-6 7.400-3.800 7-1C6.800 1.200 5.400 2.400 3.400 2.600"),
        ...svg("M6 1.800C6.400 4.800 4 7 .8 6.800C-2.600 6.700-5 5-5.200 1.800"),
    ], k);

const mushroom = (x, y, k, caps = []) =>
    cut(move(scale([
        ...svg("M-8 0C-8-6.500-4-9.500 0-9.500C4-9.500 8-6.500 8 0C8 1 6.500 1.200 5.500 .9C3 .2-3 .2-5.500 .9C-6.500 1.200-8 1-8 0Z"),
        ...caps.flatMap(([a, b, r]) => ellipse(a, b, r, r * 0.8)),
        ...svg("M-1.900 1.700C-.6 1.500 .6 1.500 1.900 1.700C1.700 5 1.900 7.500 2.800 9.500C1 10.200-1 10.200-2.800 9.500C-1.900 7.500-1.700 5-1.900 1.700Z"),
    ], k), x, y));

const oakLeaf = svg("M0 0C2-1.500 3-4 5.500-3.600C6.500-5.800 9-5.600 10-3.800C12-5 14-3.800 14.500-2C16.500-2.200 18 -.8 18.500 0C18 .8 16.500 2.200 14.500 2C14 3.800 12 5 10 3.800C9 5.600 6.500 5.800 5.500 3.600C3 4 2 1.500 0 0Z");

const blossom = (cx, cy, r, deg = 0) =>
    move(turn(around(5, svg(`M0 ${-r * 0.2}C${-r * 0.5} ${-r * 0.35} ${-r * 0.62} ${-r * 0.8} ${-r * 0.3} ${-r}L0 ${-r * 0.84}L${r * 0.3} ${-r}C${r * 0.62} ${-r * 0.8} ${r * 0.5} ${-r * 0.35} 0 ${-r * 0.2}Z`)), deg), cx, cy);

const daisy = (cx, cy, r) => move([...around(9, petal(0, -r * 0.34, r * 0.66, r * 0.4, -90)), ...circle(0, 0, r * 0.24)], cx, cy);

const ear = (() => {
    // Wheat: a curved stalk with grains in pairs.
    const stalk = pen(0, 7, -18, 0.8, [[26, 22, 0.8], [20, 10, 0.5]]);
    return [...brush(stalk), ...leaves(stalk, 6, 5.6, 2.3, 34, { from: 0.46, to: 0.92, small: 0.85, both: true }), ...(() => { const e = at(stalk, 0.98); return leaf(e.x, e.y, 5.4, 2, e.deg); })()];
})();

const vine = (() => {
    const stem = pen(-58, 2, -24, 0.3, [[20, 50, 1], [24, -52, 1.1], [24, 52, 1.1], [24, -52, 1], [24, 40, 0.3]]);
    return [...brush(stem), ...leaves(stem, 11, 8, 5.4, 62, { from: 0.06, to: 0.94, small: 1 })];
})();

export default [
    ["laurel", "Laurel branches", fill(spray(pen(5, 3, -4, 1.1, [[30, -8, 1], [24, -10, 0.4]]), 11, 9, 4, 34), circle(0, 2.6, 1.6))],
    ["olive", "Olive branch",
        fill((() => {
            const stem = pen(-44, 4, -14, 1.2, [[44, 14, 1.1], [44, 14, 0.4]]);
            return [...brush(stem), ...leaves(stem, 12, 12, 3.4, 36, { from: 0.1, to: 0.98, small: 0.7 })];
        })(), circle(-20, 3.6, 2), circle(4, -5, 2), circle(19, 5.6, 1.8))],
    ["sprig", "Sprig",
        fill(leaf(0, 2, 12, 4.2, -90), pair(leaf(0.6, 3, 11, 3.8, -52)), pair(leaf(1, 4, 10, 3.2, -18)), pair(stroke(1, 5.4, 4, 1.2, [[18, -14, 1], [14, -18, 0.2]])))],
    ["fern", "Fern", fill(spray(pen(3, 2, 0, 1, [[26, -6, 0.8], [26, -10, 0.3]]), 15, 8, 2.2, 62, { from: 0.05, to: 0.98, small: 0.22, both: true }))],
    ["wheat", "Ears of wheat", fill(pair(ear), pair(stroke(0, 7, 162, 0.8, [[10, -14, 0.5]])))],
    ["rose", "Rose",
        line(1.15, rose(1.05)),
        fill(pair(leaf(8.5, 1, 11, 6, -14)), pair(leaf(8.5, 3, 9, 4.6, 30)), pair(stroke(19, 0.5, -4, 1, [[16, 12, 0.9], [18, -8, 0.2]])))],
    ["tulip", "Tulip",
        fill(svg("M0 4C-5 4-7-1-6-9C-4-8-2.500-6.500-1.900-4.800C-1.600-7-.8-9 0-10.500C.8-9 1.600-7 1.900-4.800C2.500-6.500 4-8 6-9C7-1 5 4 0 4Z"), rule(0, 7.4, 1.2, 8), pair(leaf(0.4, 11, 17, 4.4, -34)), pair(stroke(3, 11, 0, 1.2, [[16, -6, 0.9], [16, 8, 0.2]])))],
    ["lotus", "Lotus",
        fill(leaf(0, 5, 16, 7, -90, 0.5), pair(leaf(2, 5.2, 15, 5.4, -56, 0.5)), pair(leaf(4, 5.8, 14, 4.2, -24, 0.5)), pair(taper(21, 54, 5.4, 1.1)), pair(circle(19.4, 5.4, 1)))],
    ["daisies", "Daisies",
        fill(daisy(0, 0, 8.6), daisy(-19, 1.5, 5.8), daisy(19, 1.5, 5.8), pair(leaf(27, 2, 11, 3.6, -10)), pair(leaf(27, 2.6, 8, 3, 24)))],
    ["mushrooms", "Mushrooms",
        mushroom(0, -1, 1.15, [[-3.5, -4.5, 1.5], [1.6, -6.4, 1.3], [4.2, -2.8, 1.1]]), mushroom(-16, 4, 0.66, [[-2, -5, 1.6], [3, -4, 1.4]]), mushroom(14, 2.6, 0.8, [[-3.2, -4, 1.4], [2.2, -5.4, 1.5]]),
        fill(pair(stroke(24, 10.6, -4, 0.9, [[16, 6, 0.2]])))],
    ["acorn", "Acorn and oak leaves",
        fill(svg("M-5.400-3C-5.400-6.500-3-8-.5-8.200L-.5-10.500H.8V-8.200C3.200-8 5.400-6.500 5.400-3C2-2.200-2-2.200-5.400-3Z"), svg("M-4.700-1.500C-1.500-.9 1.500-.9 4.700-1.500C4.700 3 2 6 0 8C-2 6-4.700 3-4.700-1.500Z"), pair(move(turn(oakLeaf, -8), 7.5, 0.5)))],
    ["lavender", "Lavender",
        fill(...[[-12, 1.5, -100, 0.82], [0, 0, -90, 1], [12, 1.5, -80, 0.82]].map(([x, y, a, k]) =>
            move(turn([...scale([...taper(-11, 3, 0, 0.8, 0.7), ...[0, 1, 2, 3, 4].flatMap((i) => [...leaf(1 + i * 2.6, 0, 4.2 - i * 0.35, 2.4, -38), ...leaf(1 + i * 2.6, 0, 4.2 - i * 0.35, 2.4, 38)]), ...leaf(13.6, 0, 3.6, 2, 0)], k)], a), x, y)), pair(leaf(0.6, 10.6, 10, 2, -22)))],
    ["ivy-vine", "Ivy vine", fill(vine)],
    ["blossom", "Cherry blossom",
        fill(blossom(0, 0, 9), blossom(-22, 3.4, 5, 20), blossom(23, -2.4, 5.4, -14), stroke(9, 3.6, 14, 1, [[16, -36, 1], [18, -6, 1.2], [14, 22, 0.2]]), stroke(-9, 1.6, 168, 1, [[20, 24, 1], [26, -18, 0.2]]), circle(-33, -4.2, 1.6), circle(36, 4.4, 1.5))],
    ["clover", "Four-leaf clover",
        fill(...[-45, 45, 135, 225].map((a) => turn(svg("M0-1C-3.500-2.500-6-5-5-7.800C-4.200-9.800-1.300-9.800 0-7.600C1.300-9.800 4.200-9.800 5-7.800C6-5 3.500-2.500 0-1Z"), a)), stroke(0.6, 0.6, 80, 1.1, [[11, -44, 1]]), pair(taper(13, 52, 0, 1.2)))],
    ["berries", "Berries",
        fill(circle(-4.6, 3, 3.2), circle(4.6, 3, 3.2), circle(0, -2.6, 3.2), pair(leaf(7, -0.5, 15, 5.4, -16)), pair(leaf(8, 3, 12, 4, 14)), pair(taper(24, 54, 1.6, 1)))],
];
