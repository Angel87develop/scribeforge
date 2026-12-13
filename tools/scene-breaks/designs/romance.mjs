// Hearts, letters and promises.

import { arc, brush, circle, coil, cut, diamond, fill, flipX, heart, leaf, line, move, pair, poly, rect, rule, stroke, svg, taper, turn } from "../draw.mjs";
import { rose } from "./botanical.mjs";

const both = (...args) => pair(stroke(...args));
const scallops = (n, r) => Array.from({ length: n }, (_, i) => move(arc(0, 0, r, 180, 0, r), (i - (n - 1) / 2) * r * 2)).flat();

export default [
    ["heart", "Heart", fill(heart(0, 0, 15))],
    ["three-hearts", "Three hearts", fill(heart(0, 0, 13), heart(-17, 1, 8), heart(17, 1, 8))],
    ["heart-rule", "Heart and rules", fill(heart(0, 0.4, 10), pair(taper(10, 60, 0, 1.4)))],
    ["heart-swash", "Heart and curls",
        fill(heart(0, 0, 11), both(8, 1, 14, 0.3, [[18, -44, 2], [14, 30, 1.3], ...coil(4, 1.15, 1, 1.5, 0.8)]))],
    ["twin-hearts", "Entwined hearts", line(1.3, move(turn(heart(0, 0, 14), -12), -4.6, 0), move(turn(heart(0, 0, 14), 12), 4.6, 0.6)), fill(pair(taper(18, 52, 1, 1)))],
    ["arrow-heart", "Heart and arrow",
        fill(heart(0, 0, 15), turn([...rule(-19.5, 0, 22, 1.1), ...rule(18, 0, 18, 1.1), ...poly([33, 0], [25.6, -3.4], [27.4, 0], [25.6, 3.4]), ...[0, 1, 2].flatMap((i) => [...poly([-25 - i * 2.6, -0.5], [-28 - i * 2.6, -4], [-26.6 - i * 2.6, -4], [-23.6 - i * 2.6, -0.5]), ...poly([-25 - i * 2.6, 0.5], [-28 - i * 2.6, 4], [-26.6 - i * 2.6, 4], [-23.6 - i * 2.6, 0.5])])], -14))],
    ["winged-heart", "Winged heart",
        fill(heart(0, 0.6, 12), ...[[34, -7, 2.6], [29, -2.4, 2.4], [23, 1.4, 2.1]].map(([x, y, w], i) => pair(brush([[8.4 - i * 0.6, -2 + i * 2.1, 0.5], [x * 0.55, -2.6 + y * 0.3 + i * 1.7, w], [x * 0.85, y * 0.8 - 0.6 + i * 0.7, w * 0.7], [x, y - 2, 0.15]]))))],
    ["rose-stem", "Long-stemmed rose",
        line(1, move(rose(0.86), -34, 0)),
        fill(stroke(-27.4, 1, 8, 1.1, [[34, -18, 1.1], [34, 14, 0.5]]), leaf(-12, 2.4, 11, 4.6, 30), leaf(-5, 1.6, 11, 4.6, -42), leaf(10, -0.4, 10, 4, 28), leaf(18, -1, 9, 3.6, -38), ...[[-19, 2.4, 1], [3, 0.6, 1], [27, -1, -1]].map(([x, y, s]) => poly([x - 1, y], [x + 1.6, y], [x - 0.4, y + 2.6 * s])))],
    ["letter", "Love letter",
        line(1.2, svg("M-13-8H13V8H-13Z"), svg("M-13-8L-2.800 .2M13-8L2.800 .2")), fill(heart(0, 2, 6.4), pair(taper(19, 52, 0, 1)))],
    ["rings", "Wedding rings", cut(circle(-4.6, 0, 7.4), circle(-4.6, 0, 5.9)), cut(circle(4.6, 0, 7.4), circle(4.6, 0, 5.9)), fill(diamond(0, -10.4, 2.2, 2), pair(taper(17, 52, 0, 1)))],
    ["heart-key", "Key to the heart",
        cut(move(turn(heart(0, 0, 15), 90), -19, 0), move(turn(heart(0, 0, 8), 90), -19, 0)), fill(rect(-12.4, -0.8, 36, 1.6), rect(15, 0, 1.9, 5.4), rect(18.6, 0, 1.9, 4), rect(22, 0, 1.6, 5.4), circle(-9.4, 0, 1.8))],
    ["lace", "Lace",
        line(0.9, move(scallops(9, 6), 0, -2)), fill(rule(0, -2.6, 110, 1), ...Array.from({ length: 9 }, (_, i) => circle((i - 4) * 12, 0.8, 1.1)), ...Array.from({ length: 8 }, (_, i) => circle((i - 3.5) * 12, 3.4, 0.8)))],
    ["bow", "Ribbon bow",
        fill(svg("M-1.600 0C-5-6-13-8-15-5C-16.500-2.500-14 4-10 4.500C-6 5-3 2.500-1.600 0Z"), flipX(svg("M-1.600 0C-5-6-13-8-15-5C-16.500-2.500-14 4-10 4.500C-6 5-3 2.500-1.600 0Z")), circle(0, 0, 2.3), pair(brush([[1, 1.4, 1.4], [5, 6, 2], [13, 8, 1.6], [26, 4.6, 1.1], [46, 4.4, 0.2]])))],
];
