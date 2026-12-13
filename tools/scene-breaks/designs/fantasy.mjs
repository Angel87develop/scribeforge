// Swords, crowns and spells.

import { around, brush, circle, cut, diamond, fill, flipX, line, move, pair, poly, rect, scale, sparkle, star, stroke, svg, taper, turn } from "../draw.mjs";

const both = (...args) => pair(stroke(...args));

/** A sword pointing right, its guard at the origin. */
const sword = (len = 46) => [
    ...poly([1.6, -1.9], [len - 7, -1.5], [len, 0], [len - 7, 1.5], [1.6, 1.9]),
    ...svg("M-.9-7.200C.2-7.800 1.300-7.200 1.200-6C.9-3 .9 3 1.200 6C1.300 7.200 .2 7.800-.9 7.200C-.2 4-.2-4-.9-7.200Z"),
    ...rect(-10, -1.1, 9.4, 2.2), ...circle(-12, 0, 2.4),
];
/** The groove along the blade, to cut out. */
const groove = (len = 46) => poly([4, -0.35], [len - 13, -0.15], [len - 13, 0.15], [4, 0.35]);

export const flame = svg("M0 10C-6 10-8.500 6-7.500 1.500C-6.800-1.500-4.500-2.800-4.200-6C-2.200-5-1.300-3.200-1.300-1.500C1-4 1.500-8-.5-12C4.500-9.500 8.500-4 8 2.500C7.600 7 4.500 10 0 10ZM.2 8.300C2.600 8.300 3.900 6.300 3.600 4C3.300 2 1.800 .8 1.400-1C-.2 .4-2.600 2.200-2.800 4.800C-3 7-1.800 8.300 .2 8.300Z");

const gem = [...svg("M-8-5.500H8L12-1L0 10L-12-1Z"), ...svg("M-12-1H12M-8-5.500L-4.500-1L0-5.500L4.500-1L8-5.500M-4.500-1L0 10L4.500-1")];

const axe = [
    ...rect(-0.9, -9, 1.8, 21), ...circle(0, 12.4, 1.5), ...poly([-1.4, -9], [0, -11.5], [1.4, -9]),
    ...pair(svg("M1.400-6.500C4.500-6.500 7-8 9-10C11.800-5.500 11.800 .5 9 5C7 3 4.500 1.500 1.400 1.500Z")),
];

const rune = (d, x) => move(svg(d), x, 0);

/** Three loops of one band. */
const knot = around(3, svg("M0 1.500C-5.500-2.500-6.500-8.500 0-12C6.500-8.500 5.500-2.500 0 1.500"));

const dragonWing = svg("M3 3C6-1 8-6 9-12C10.500-9.500 13-8 16-8.500C22-9.500 28-8.500 34-4C30-4 27.500-3 26-.5C23-2.500 20-2 18.500 1C16 -.5 13.500 .5 12 3.500C9.500 2 6.500 2.500 3 3Z");

/** Feathers of an arrow: slanted strips on both sides of the shaft. */
export const fletching = (x, n, step = 2.4, h = 3.6) =>
    Array.from({ length: n }, (_, i) =>
        [-1, 1].flatMap((s) => poly([x + i * step, 0.5 * s], [x - h * 0.75 + i * step, h * s], [x - h * 0.75 + 1.5 + i * step, h * s], [x + 1.5 + i * step, 0.5 * s])),
    ).flat();

const crossed = (shape, deg, dx, dy) => move(turn(shape, deg), dx, dy);

export default [
    ["sword", "Sword", cut(move(sword(62), -24.5, 0), move(groove(62), -24.5, 0))],
    ["crossed-swords", "Crossed swords",
        cut(crossed(sword(30), -38, -8.6, 6.8), crossed(groove(30), -38, -8.6, 6.8)),
        cut(flipX(crossed(sword(30), -38, -8.6, 6.8)), flipX(crossed(groove(30), -38, -8.6, 6.8)))],
    ["facing-daggers", "Facing daggers", fill(pair(move(flipX(scale(sword(34), 0.8)), 42, 0)), diamond(0, 0, 3, 4.4))],
    ["crown", "Crown",
        cut(svg("M-12 7L-14-5L-7.500 0L0-8.500L7.500 0L14-5L12 7Z"), rect(-10.6, 3.4, 21.2, 1.1)),
        fill(circle(-14.6, -6.8, 1.7), circle(0, -10.4, 1.9), circle(14.6, -6.8, 1.7), pair(taper(19, 54, 3, 1.1)))],
    ["gem", "Cut gem", line(1.15, gem), fill(pair(taper(17, 52, 0, 1)))],
    ["crystals", "Crystals",
        cut(poly([0, -12], [3.6, -7.5], [3, 8], [-3, 8], [-3.6, -7.5]), poly([0.7, -8.6], [2.2, -6.8], [1.9, 6.6], [0.7, 6.6])),
        fill(pair(turn(poly([7, -4.5], [9.4, -1.4], [9.2, 8], [5.4, 8], [4.8, -1.6]), 16, 6, 8)), pair(turn(poly([13, 1], [14.6, 3], [14.6, 8], [11.8, 8], [11.4, 3]), 30, 12, 8)), pair(taper(20, 50, 7.5, 1.1)))],
    ["potion", "Potion",
        cut(
            svg("M-2.800-10H2.800V-8.600H2V-3.800C6-2.600 8.600 .4 8.600 4C8.600 8.500 5 11 0 11C-5 11-8.600 8.500-8.600 4C-8.600 .4-6-2.600-2-3.800V-8.600H-2.800Z"),
            svg("M-.7-8.600H.7V-2.700C4.600-1.800 7 .2 7.200 2.600C4 4 1.500 1.200-1.600 1.400C-4 1.600-5.500 2.800-7.100 2.800C-6.800 .2-4.400-1.800-.7-2.700Z"),
            circle(2.6, 5.6, 1.1), circle(-1.8, 7, 0.8),
        ),
        fill(circle(4.4, -6.4, 0.9), circle(5.8, -10, 1.3), pair(taper(14, 48, 10, 1.1)))],
    ["spell", "Wand and sparks",
        fill(turn([...taper(-34, 8, 0, 2.6, 1.5), ...rect(-36, -1.7, 4, 3.4)], -12), sparkle(15.5, -3.4, 4, 8, 1.4), sparkle(27, 3.6, 4, 4.4, 0.8), sparkle(27.6, -8, 4, 3, 0.6), circle(21.5, 6.8, 0.9), circle(34.5, -2, 0.9))],
    ["runes", "Runes",
        line(1.3,
            rune("M0-7V7M0-7L5-3.600L0-.4L5 7", -42), rune("M0-7V7M0-4L5-7.600M0 .6L5-3", -28), rune("M0-7V7M-4.400-3.600L4.400 3.600M4.400-3.600L-4.400 3.600", -12),
            rune("M0-7V7M0-7L5-2.400M0-7L-5-2.400", 3), rune("M0-7V7M0-3.500L4.600 0L0 3.500", 14), rune("M-2-7L3-2L-2 2L3 7", 28), rune("M-4-7V7M4-7V7M-4-2.500L4 2.500", 42))],
    ["triquetra", "Triquetra", line(1.5, move(scale(knot, 0.82), 0, 2), circle(0, 2.4, 5)), fill(pair(taper(17, 52, 2, 1)))],
    ["celtic-band", "Celtic braid",
        line(1.5, ...Array.from({ length: 7 }, (_, i) => move(svg("M-8 0C-4-7 4-7 8 0M-8 0C-4 7 4 7 8 0"), (i - 3) * 11.5))),
        fill(...Array.from({ length: 7 }, (_, i) => diamond((i - 3) * 11.5, 0, 1.5)))],
    ["dragon", "Dragon wings",
        fill(pair(dragonWing), svg("M0-9C1.500-7.500 2.200-5.500 1.600-3.500C3 -1 2.800 3 1 6C.6 8 .3 10 0 12C-.3 10-.6 8-1 6C-2.800 3-3-1-1.600-3.500C-2.200-5.500-1.500-7.500 0-9Z"), pair(svg("M1-7.500L3.400-11.500L2-5.600Z")))],
    ["castle", "Castle",
        cut(
            svg("M-13 9V-3H-12V-5H-10V-3H-9V-5H-7V-3H-6V2H-4V-8H-4.800V-10.500H-2.800V-9H-1V-10.500H1V-9H2.800V-10.500H4.800V-8H4V2H6V-3H7V-5H9V-3H10V-5H12V-3H13V9Z"),
            svg("M-2 9V5A2 2 0 0 1 2 5V9Z"), rect(-0.7, -5, 1.4, 3.4), rect(-10, 0, 1.2, 3), rect(8.8, 0, 1.2, 3),
        ),
        fill(svg("M-.4-10.500V-16H.4L5-14.200L.4-12.400V-10.500Z"), pair(taper(16, 50, 8.4, 1.2)))],
    ["shield", "Shield",
        cut(svg("M0-10C3-8 6.500-7.200 9.500-7.200C10 1 7.500 7.500 0 11C-7.500 7.500-10 1-9.500-7.200C-6.500-7.200-3-8 0-10Z"), svg("M0-8.100C2.500-6.500 5.300-5.800 7.900-5.600C8 1 6 6.200 0 9.300C-6 6.200-8 1-7.900-5.600C-5.300-5.800-2.500-6.500 0-8.100Z"), star(0, 0.2, 4, 6, 1.8)),
        fill(pair(taper(15, 50, 0, 1.2)))],
    ["flame", "Flame", cut(flame), fill(pair(stroke(12, 5, -8, 1.4, [[18, 18, 1.1], [18, -18, 0.2]])))],
    ["battle-axes", "Battle axes", fill(pair(turn(move(scale(axe, 0.86), 0, -6.4), 46)))],
    ["bow-arrow", "Bow and arrow",
        line(1.4, svg("M-4-13C1-12 5-6 5 0C5 6 1 12-4 13")), line(0.6, svg("M-4-13L-12 0L-4 13")),
        fill(rect(-12, -0.6, 32, 1.2), poly([27, 0], [19, -3.2], [21, 0], [19, 3.2]), fletching(-11, 3))],
    ["tree-of-life", "Tree of life",
        fill(
            brush([[0, 11, 4.4], [0.3, 5, 2.4], [0, -1, 2], [0, -9, 0.4]]),
            ...[[2, -38, 12, 1.5], [-1, -58, 11, 1.3], [4.4, -18, 11, 1.4]].map(([y, a, l, w]) => both(0, y, a, w, [[l, -14, 0.3]])),
            both(0.6, 9, 24, 1.6, [[10, -24, 0.3]]),
            ...[[3.6, -12], [8.6, -8], [12.2, -3], [10.8, 2.6], [6, -3.4], [5.2, 1.4]].map(([x, y]) => pair(circle(x, y, 1.7))), circle(0, -11.6, 1.8),
        ),
        line(0.9, circle(0, -0.6, 15))],
];
