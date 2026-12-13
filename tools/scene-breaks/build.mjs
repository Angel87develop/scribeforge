// Draws every scene break and writes them to the file that the editor and the
// compiler read.
//
// Usage: node tools/scene-breaks/build.mjs             write designs.json
//        node tools/scene-breaks/build.mjs sheet.html  also a page to look at them
//
// To add a design, draw it in designs/<group>.mjs, run this, and add its name
// to src/shared/i18n/es.ts. Never change the id of a published design: the
// documents that use it remember it.

import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { build, EM } from "./draw.mjs";
import { GROUPS } from "./designs/index.mjs";

const OUT = join(dirname(fileURLToPath(import.meta.url)), "../../src/features/Scene Breaks/designs.json");

const designs = GROUPS.flatMap((g) => g.designs.map(([id, name, ...parts]) => build({ id, name, group: g.id, parts: parts.flat() })));
const ids = new Set();
for (const d of designs) {
    if (ids.has(d.id)) throw new Error(`repeated id: ${d.id}`);
    ids.add(d.id);
    if (d.parts.some((p) => /NaN|undefined/.test(p.d))) throw new Error(`bad number in ${d.id}`);
}

// One design per line keeps the file readable in a diff.
const json = `{
"em": ${EM},
"groups": ${JSON.stringify(GROUPS.map(({ id, name }) => ({ id, name })))},
"designs": [
${designs.map((d) => JSON.stringify(d)).join(",\n")}
]
}
`;
writeFileSync(OUT, json);
console.log(`${designs.length} designs, ${Math.round(json.length / 1024)} KB`);

const sheet = process.argv[2];
if (sheet) {
    const only = process.argv[3]?.split(",");
    const draw = (d, px) =>
        `<svg width="${(d.w / EM) * px}" height="${(d.h / EM) * px}" viewBox="0 0 ${d.w} ${d.h}">${d.parts
            .map((p) => (p.s ? `<path d="${p.d}" fill="none" stroke="currentColor" stroke-width="${p.s}" stroke-linecap="round" stroke-linejoin="round"/>` : `<path d="${p.d}" fill="currentColor"${p.e ? ' fill-rule="evenodd"' : ""}/>`))
            .join("")}</svg>`;
    const list = designs.filter((d) => !only || only.includes(d.group) || only.includes(d.id));
    writeFileSync(sheet, `<!doctype html><meta charset="utf-8"><style>body{font:11px sans-serif;margin:12px;background:#fffdf8;color:#1f1c18}main{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}div{border:1px solid #ddd;padding:10px 4px 4px;text-align:center}span{display:block;height:64px;display:flex;align-items:center;justify-content:center}small{display:block;color:#777}i{display:block;height:24px}</style><main>${list
        .map((d) => `<div><span>${draw(d, 34)}</span><i>${draw(d, 15)}</i><small>${d.id} · ${(d.w / EM).toFixed(1)}×${(d.h / EM).toFixed(1)}em</small></div>`)
        .join("")}</main>`);
}
