// Plain shapes and punctuation.

import { arc, brush, circle, cut, diamond, fill, line, pair, poly, rect, rule, seg, svg, taper } from "../draw.mjs";

const row = (n, step, shape) => Array.from({ length: n }, (_, i) => shape((i - (n - 1) / 2) * step, i)).flat();

export default [
    ["short-rule", "Short rule", fill(rule(0, 0, 30, 1.4))],
    ["thick-rule", "Thick rule", fill(rule(0, 0, 44, 3))],
    ["bold-dots", "Bold dots", fill(row(3, 12, (x) => circle(x, 0, 2.6)))],
    ["fading-dots", "Fading dots", fill(...[[0, 3], [8.6, 2.4], [16, 1.9], [22.4, 1.4], [28, 1], [32.6, 0.7]].map(([x, r]) => (x ? pair(circle(x, 0, r)) : circle(0, 0, r))))],
    ["dash-dot", "Dash and dot", fill(pair(rule(15, 0, 18, 1.3)), circle(0, 0, 1.6), pair(circle(29, 0, 1.1)))],
    ["wave", "Wave", line(1.4, svg("M-15 0C-11-6-5-6 0 0S11 6 15 0"))],
    ["ripples", "Ripples", line(1.2, svg("M-42 0C-39-4.500-31.500-4.500-28 0S-17.500 4.500-14 0S-3.500-4.500 0 0S10.500 4.500 14 0S24.500-4.500 28 0S38.500 4.500 42 0"))],
    ["zigzag", "Zigzag", line(1.3, svg("M-35 2.500L-30-2.500L-25 2.500L-20-2.500L-15 2.500L-10-2.500L-5 2.500L0-2.500L5 2.500L10-2.500L15 2.500L20-2.500L25 2.500L30-2.500L35 2.500"))],
    ["chevrons", "Chevrons", line(1.6, ...[-9, 0, 9].map((x) => svg(`M${x - 2.5} -4.500L${x + 2.5} 0L${x - 2.5} 4.500`)))],
    ["pause", "Pause sign", fill(rect(-4.4, -5.5, 3, 11), rect(1.4, -5.5, 3, 11))],
    ["ring-dot", "Ring and dot", cut(circle(0, 0, 6.4), circle(0, 0, 4.4)), fill(circle(0, 0, 1.9))],
    ["rings-row", "Linked circles", line(1.1, row(5, 8.4, (x) => circle(x, 0, 5.6)))],
    ["open-circle", "Open circle", line(1.2, circle(0, 0, 4.6)), fill(pair(rule(27, 0, 40, 0.9)))],
    ["offset-rules", "Offset rules", fill(rect(-30, -3, 34, 1.2), rect(-4, 1.8, 34, 1.2))],
    ["steps", "Steps", line(1.2, svg("M-44 3H-6V-3H44"))],
    ["square-trio", "Squares", fill(row(3, 12, (x, i) => (i === 1 ? rect(x - 3.2, -3.2, 6.4, 6.4) : rect(x - 2.2, -2.2, 4.4, 4.4))))],
    ["triangles", "Triangles", fill(poly([0, -4.6], [5.6, 4.6], [-5.6, 4.6]), pair(poly([12, 4.6], [17.6, -4.6], [6.4, -4.6])))],
    ["slashes", "Slashes", line(1.6, ...[-7, 0, 7].map((x) => seg(x + 2.4, -5.4, x - 2.4, 5.4)))],
    ["plus-trio", "Plus signs", fill(row(3, 14, (x) => svg(`M${x - 0.75} -4H${x + 0.75}V-.75H${x + 4}V.75H${x + 0.75}V4H${x - 0.75}V.75H${x - 4}V-.75H${x - 0.75}Z`)))],
    ["brackets", "Brackets", line(1.4, pair(svg("M8-6H12V6H8"))), fill(row(3, 5, (x) => circle(x, 0, 1.2)))],
    ["deco-fan", "Art deco", fill(...[0, 1, 2, 3].map((i) => pair(rect(1.6 + i * 3.4, -7 + i * 1.9, 1.4, 14 - i * 3.8))), diamond(0, 0, 1.1, 8), pair(rule(37, 0, 44, 1.2)), pair(rule(32, -2.6, 30, 0.6)), pair(rule(32, 2.6, 30, 0.6)))],
    ["scales", "Scales", line(1, row(9, 9, (x) => [...arc(x, 2.4, 4.5, 180, 360), ...arc(x, 2.4, 2, 180, 360)])), fill(rule(0, 4, 81, 0.9))],
    ["beads", "Beads", fill(rule(0, 0, 104, 0.7), row(9, 12, (x, i) => (i % 2 ? circle(x, 0, 1.5) : diamond(x, 0, 2.8))))],
    ["pilcrow", "Pilcrow", fill(svg("M5.500-8V-6.400H4V8H2.400V-6.400H.2V8H-1.400V.8C-4.800 .8-7-1-7-3.600C-7-6.400-4.800-8-1.200-8Z"))],
    ["section", "Section sign", line(1.6, svg("M4-6.200C3.200-8.200-3.600-8.800-3.800-5.200C-3.900-2 4.200-1.600 4.200 1.600C4.200 3.200 2.600 4 1.200 4M-4 6.200C-3.200 8.200 3.600 8.800 3.800 5.200C3.900 2-4.200 1.600-4.200-1.600C-4.200-3.200-2.600-4-1.200-4"))],
    ["comma-dots", "Comma and dots", fill(svg("M0-3.600A2.700 2.700 0 0 1 2.700-.9C2.700 2 .8 4.200-1.800 5C-.4 3.600 .2 2.600 .2 1.600A2.600 2.600 0 0 1 0-3.600Z"), pair(circle(13, 0, 1.4)), pair(circle(24, 0, 1.1)), pair(circle(34, 0, 0.8)))],
    ["brush-stroke", "Brush stroke", fill(brush([[-40, 1.6, 1.2], [-32, -0.4, 4], [-16, -1.2, 4.8], [2, 0.2, 4.2], [20, 0.6, 3], [34, -0.8, 1.6], [44, -2, 0.2]]), brush([[10, 3.6, 0.2], [24, 3.2, 0.9], [38, 1.8, 0.2]]), brush([[-30, 3.6, 0.2], [-16, 3.4, 0.8], [-2, 4, 0.2]]))],
    ["half-circles", "Half circles", fill(row(5, 10, (x, i) => (i % 2 ? svg(`M${x - 4.4} 0A4.400 4.400 0 0 0 ${x + 4.4} 0Z`) : svg(`M${x - 4.4} 0A4.400 4.400 0 0 1 ${x + 4.4} 0Z`))))],
    ["arrowheads", "Meeting points", fill(diamond(0, 0, 2.6), pair(poly([6.4, 0], [14, -3.8], [12, 0], [14, 3.8])), pair(taper(12, 46, 0, 1.2)))],
];
