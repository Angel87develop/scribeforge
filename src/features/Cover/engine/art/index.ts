/// The drawings that a cover can have behind. Each one is made of numbers: it
/// has no pictures, and the same seed always gives the same one.

import type { Cover } from "../../lib/model";
import type { Sheet } from "../../lib/sheet";
import { LAND } from "./land";
import { LINES } from "./lines";
import { NIGHT } from "./night";
import { PATTERNS } from "./pattern";
import { noiseOf, rngOf, type Art } from "./scene";

export type { Art } from "./scene";

export const ARTS: Art[] = [...LAND, ...NIGHT, ...PATTERNS, ...LINES];

const byId = new Map(ARTS.map((a) => [a.id, a]));
export const artOf = (id: string) => byId.get(id);

/** Draws the background of the sheet, without its picture. The context is in
 *  millimetres, and `k` is how many pixels each one has. */
export function paintArt(c: CanvasRenderingContext2D, { ground }: Pick<Cover, "ground">, sheet: Sheet, k: number) {
    const art = artOf(ground.art);
    c.fillStyle = ground.colors[0] ?? "#ffffff";
    c.fillRect(0, 0, sheet.width, sheet.height);
    if (!art) return;
    const { front, back, spine } = sheet.panels;
    if (!front || !back || !spine) return;
    const usual = art.palettes[0];
    c.save();
    if (ground.frontOnly) {
        c.beginPath();
        c.rect(front.x, 0, front.w + (sheet.panels.flapFront ? 0 : sheet.bleed), sheet.height);
        c.clip();
    }
    const seed = ground.seed || 1;
    art.paint({
        c,
        w: sheet.width,
        h: sheet.height,
        front,
        back,
        spine,
        cx: front.x + front.w / 2,
        colors: usual.map((color, i) => ground.colors[i] ?? color),
        scale: ground.scale || 1,
        seed,
        r: rngOf(seed),
        noise: noiseOf(seed),
        k,
    });
    c.restore();
}
