// The marks of traditional printing.

import { around, brush, circle, diamond, fill, leaf, line, move, pair, petal, rule, seg, stroke, svg, swell, taper } from "../draw.mjs";

/** A printed asterisk: six drops around a point. */
export const asterisk = (cx, cy, r) =>
    move(around(6, svg(`M0 0C${-r * 0.12} ${-r * 0.3} ${-r * 0.3} ${-r * 0.75} ${-r * 0.2} ${-r * 0.92}C${-r * 0.12} ${-r * 1.05} ${r * 0.12} ${-r * 1.05} ${r * 0.2} ${-r * 0.92}C${r * 0.3} ${-r * 0.75} ${r * 0.12} ${-r * 0.3} 0 0Z`)), cx, cy);

/** The ivy leaf printers call a hedera. */
export const hedera = () => [
    fill(svg("M-1 7C-3.500 4-9 2-9-2.500C-9-6-6-7.500-3.500-6.500C-1.800-5.800-.8-4.500-.3-3C.2-5 1.500-6.800 3.800-7C7-7.200 8.500-4 7.500-1.200C6.200 2.500 1.500 4 -1 7Z")),
    line(1.1, svg("M-1 6.500C-.8 9.500 1 11.500 4.500 11C6.800 10.600 7.300 8.600 6 7.900")),
];

const greek = () => {
    // One meander, repeated.
    const one = svg("M0 4.500V-4.500H11V2.200H4.800V-1.300H7.600");
    return [...Array(7)].flatMap((_, i) => move(one, -49 + i * 14)).concat(seg(49, 4.5, 49, -4.5), [...Array(7)].flatMap((_, i) => seg(-49 + i * 14 + 11, 4.5, -49 + i * 14 + 14, 4.5)));
};

export default [
    ["line", "Line", fill(rule(0, 0, 112, 0.9))],
    ["dinkus", "Three asterisks", fill(asterisk(-20, 0, 5), asterisk(0, 0, 5), asterisk(20, 0, 5))],
    ["asterism", "Asterism", fill(asterisk(0, -4.6, 4.4), asterisk(-6.4, 5, 4.4), asterisk(6.4, 5, 4.4))],
    ["three-dots", "Three dots", fill(circle(-14, 0, 1.7), circle(0, 0, 1.7), circle(14, 0, 1.7))],
    ["hedera", "Ivy leaf", hedera()],
    ["swelled-rule", "Swelled rule", fill(swell(0, 0, 130, 2.6))],
    ["rule-diamond", "Rule and diamond", fill(rule(-34, 0, 48, 0.9), rule(34, 0, 48, 0.9), diamond(0, 0, 4.2))],
    ["double-rule", "Double rule", fill(rule(0, -1.9, 120, 1.7), rule(0, 1.5, 120, 0.6))],
    ["rule-dots", "Rule and dots", fill(rule(-40, 0, 46, 0.8), rule(40, 0, 46, 0.8), circle(-9, 0, 1.3), circle(0, 0, 2.1), circle(9, 0, 1.3))],
    ["three-diamonds", "Three diamonds", fill(diamond(0, 0, 5.2), diamond(-13, 0, 3.4), diamond(13, 0, 3.4))],
    ["printers-flower", "Printer’s flower", fill(around(4, petal(0, -1.6, 9, 7, -90)), around(4, leaf(1.2, -1.2, 6.5, 2.2, -45)))],
    ["flower-rule", "Rule and flower",
        fill(around(8, petal(0, -1.7, 5, 3, -90)), circle(0, 0, 1.1), pair(taper(10, 60, 0, 1.6)), pair(circle(10, 0, 1.5)))],
    ["scrolled-rule", "Scrolled rule",
        fill(pair(stroke(7, 0, 0, 0.9, [[36, 0, 0.9], [8, 30, 1.2], [13, -150, 1.6], [9, -140, 1.4], [5, -120, 0.9]])), diamond(0, 0, 2.6))],
    ["inscription", "Inscription rule", fill(pair(rule(31, 0, 46, 0.8)), pair(rule(54, 0, 1, 7)), pair(diamond(8, 0, 1.8)), diamond(0, 0, 3.2))],
    ["greek-key", "Greek key", line(1.1, greek())],
    ["bracket-rule", "Brace", fill(pair(brush([[0.15, 4.4, 0.6], [1.4, 1.2, 1.4], [5, -0.6, 2.1], [14, -1, 1.7], [32, -0.4, 1.1], [56, 1.6, 0.3]])))],
];
