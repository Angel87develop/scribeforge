// Draws the marks of the quote styles and writes them to the file that the
// editor and the compiler read.
//
// Usage: node tools/quotes/build.mjs

import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { build, circle, cut, fill, move, scale, svg, turn } from "../scene-breaks/draw.mjs";
import { GROUPS } from "../scene-breaks/designs/index.mjs";

const OUT = join(dirname(fileURLToPath(import.meta.url)), "../../src/features/Quotes/marks.json");

// One half of an opening mark, shaped like a 6: the ball has radius 1.
const six = svg(
    "M-1 0.05C-1.05 -1.3 -0.3 -2.15 0.95 -2.45L1.08 -2.12C0.3 -1.8 -0.1 -1.4 -0.12 -0.98C0.55 -1.05 1 -0.6 1 0C1 0.58 0.57 1 0 1C-0.6 1 -0.98 0.62 -1 0.05Z",
);
const open = (size) => scale([...move(six, -1.22), ...move(six, 1.22)], size);

const marks = [
    { id: "open", parts: [fill(open(3.4))] },
    { id: "close", parts: [fill(turn(open(3.4), 180))] },
    // A disc with the mark cut out of it, so whatever is behind shows.
    { id: "disc", parts: [cut(circle(0, 0, 14.5), move(open(3.1), 0, 2.2))] },
];
const leaf = GROUPS.flatMap((g) => g.designs).find(([id]) => id === "hedera");
marks.push({ id: "leaf", parts: leaf.slice(2).flat() });

const drawn = marks.map(build);
writeFileSync(OUT, `[\n${drawn.map((d) => JSON.stringify(d)).join(",\n")}\n]\n`);
console.log(drawn.map((d) => `${d.id} ${d.w}×${d.h}`).join(", "));
