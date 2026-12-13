// Moons, stars and planets.

import { around, circle, cut, diamond, ellipse, fill, flipX, line, move, pair, poly, rule, seg, sparkle, star, svg, taper, turn } from "../draw.mjs";

/** A moon whose horns point to the right. A larger `k` makes it thinner. */
const crescent = (cx, cy, r, k = 0.1) => {
    const inner = r * (0.88 + k * 0.1);
    return move(svg(`M${r * 0.5} ${-r * 0.866}A${r} ${r} 0 1 0 ${r * 0.5} ${r * 0.866}A${inner} ${inner} 0 1 1 ${r * 0.5} ${-r * 0.866}Z`), cx, cy);
};
const halfMoon = svg("M-15-5A5 5 0 0 0-15 5Z");
const rays = (n, from, to, w) => around(n, poly([-w / 2, -from], [0, -to], [w / 2, -from]));
const sparks = (...list) => list.flatMap(([x, y, r]) => sparkle(x, y, 4, r, r * 0.18));

export default [
    ["moon-phases", "Phases of the moon",
        fill(circle(0, 0, 6), pair(halfMoon), crescent(-28, 0, 4.4), flipX(crescent(-28, 0, 4.4))), line(0.7, pair(circle(-40, 0, 3.4)))],
    ["crescent", "Crescent moon", fill(crescent(0, 0, 8))],
    ["moon-stars", "Moon and stars",
        fill(move(turn(crescent(0, 0, 8.4), -18), 0.6, 0), sparks([5, -1, 4.2], [-19, 1.6, 4.4], [19, 2.4, 4.4], [-37, 1.5, 2.8], [37, 1.8, 2.8]), circle(-28.5, -2.6, 0.9), circle(28.5, -2, 0.9))],
    ["star", "Star", fill(sparkle(0, 0, 4, 10.5, 1.9), around(4, poly([-0.8, -1.4], [0, -6], [0.8, -1.4]), 45))],
    ["three-stars", "Three stars", fill(star(0, -0.6, 5, 7.4, 3), star(-17, 1, 5, 4.6, 1.9), star(17, 1, 5, 4.6, 1.9))],
    ["star-rule", "Star and rules", fill(star(0, 0, 8, 7.4, 3), pair(taper(11, 60, 0, 1.3)), pair(diamond(11.4, 0, 1.9)))],
    ["stardust", "Stardust",
        fill(
            sparks([0, 0, 7.4], ...[[12, -2.4, 3.6], [20, 2.4, 2.6], [29, -1, 4], [38, 2, 2.4], [46, -1.6, 2.8]].flatMap(([x, y, r]) => [[x, y, r], [-x, -y, r]])),
            ...[[8, 4.6], [16, -5.6], [25, 4.6], [34, -4.6], [42, 4], [52, 1]].flatMap(([x, y]) => [circle(x, y, 0.65), circle(-x, -y, 0.65)]),
        )],
    ["shooting-star", "Shooting star",
        fill(star(26, 2, 5, 7, 2.9, -76), poly([18.5, -1.6], [-34, -5.4], [18, 0.2]), poly([17.4, 1.6], [-42, 0.6], [18.4, 3.2]), poly([19, 5], [-22, 6], [20.4, 6.4]))],
    ["sun", "Sun", fill(circle(0, 0, 5), rays(8, 6.8, 12.2, 2.4), turn(rays(8, 6.8, 9.6, 1.6), 22.5), pair(taper(17, 54, 0, 1.2)))],
    ["sunrise", "Sunrise",
        fill(
            svg("M-7 5A7 7 0 0 1 7 5Z"),
            ...[-72, -48, -24, 0, 24, 48, 72].map((a) => move(turn(poly([-0.9, -9.2], [0, a % 48 ? -12.6 : -15.4], [0.9, -9.2]), a), 0, 5)),
            rule(0, 7, 96, 0.9), rule(0, 9.6, 56, 0.8), rule(0, 12, 24, 0.7),
        )],
    ["sun-moon", "Sun and moon",
        fill(crescent(-0.8, 0, 6.4, 0.2), around(16, poly([-0.9, -8.4], [0, -12], [0.9, -8.4])), circle(3, 0, 1.4), pair(taper(21, 52, 0, 1.1)), pair(sparkle(16.6, 0, 4, 3, 0.6)))],
    ["eclipse", "Eclipse", cut(circle(0, 0, 8.4), circle(0.9, -0.5, 7)), fill(sparkle(-6.2, 5, 4, 5, 0.9), pair(taper(15, 56, 0, 1.4)))],
    ["constellation", "Constellation",
        line(0.6, svg("M-45 4L-30-4.500L-13 1.500L3-5L15 5L33 2L46-5")),
        fill(...[[-45, 4, 1.7], [-30, -4.5, 2.3], [-13, 1.5, 1.6], [33, 2, 1.7], [46, -5, 2]].map(([x, y, r]) => circle(x, y, r)), sparkle(3, -5, 4, 5.4, 1), circle(15, 5, 2.2))],
    ["saturn", "Ringed planet",
        fill(turn([
            ...svg("M-6.100-1.200A6.200 6.200 0 0 1 6.100-1.200C3.500 1.200-3.500 1.200-6.100-1.200Z"),
            ...svg("M-5.900 2.200C-3 3.600 3 3.600 5.900 2.200A6.200 6.200 0 0 1-5.900 2.200Z"),
        ], -16)),
        line(1.1, turn(svg("M-7.200-1.600C-11-.8-13.400 .4-13 1.600C-12.400 3.400-6 2.900 0 2.200C6 1.500 13.400-.6 13-2.400C12.700-3.600 10-3.300 7-2.600"), -8)),
        fill(sparks([-22, -3, 3.4], [22, 3, 3.4]), circle(-30, 3, 0.9), circle(30, -3, 0.9))],
    ["planets", "Line of planets",
        line(0.55, seg(-56, 0, -46.5, 0), seg(-40.5, 0, -32.2, 0), seg(-25.8, 0, -10, 0), seg(10, 0, 22.4, 0), seg(33.6, 0, 41, 0), seg(47, 0, 56, 0)),
        fill(circle(-43.5, 0, 2), circle(-29, 0, 2.6), circle(28, 0, 4.6), circle(44, 0, 2.2)),
        cut(circle(0, 0, 8), ellipse(0, -2.6, 6.6, 0.5), ellipse(0, 2.2, 6.8, 0.6))],
];
