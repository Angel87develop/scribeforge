/// The cover for the printer: a picture of the sheet and, over it, the letters
/// and the bars that can go as what they are.

import { t } from "../../../shared/i18n";
import { api, type PrintMark, type PrintSheet } from "../../../shared/ipc";
import { isFoil, rgb } from "../engine/color";
import { barsOf, drawCover, linesOf, type PaintInfo } from "../engine/paint";
import { letterPlaces } from "../engine/text";
import { PT, type Cover, type CoverItem, type TextItem } from "./model";
import { toSheet, turned, turnOf, type Point, type Sheet } from "./sheet";

/** Pixels per millimetre: 300 in each inch. */
const PRINT = 300 / 25.4;

/** The letters of a PDF of ours (see `compile/letters.rs`). */
const WRITABLE = /^[\x20-\x7e\xa0-\xff€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ\n\r\t]*$/;

/** The corners of an item, on the sheet. */
export function cornersOf(item: CoverItem, sheet: Sheet): Point[] {
    const [mx, my] = toSheet(sheet, item.panel, [item.x, item.y]);
    const turn = turnOf(sheet, item.panel) + (item.turn ?? 0);
    return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sy]) => {
        const [x, y] = turned([(sx * item.w) / 2, (sy * item.h) / 2], turn);
        return [mx + x, my + y];
    });
}

export function boundsOf(item: CoverItem, sheet: Sheet) {
    const corners = cornersOf(item, sheet);
    const [xs, ys] = [corners.map((p) => p[0]), corners.map((p) => p[1])];
    return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
}

/** Something that comes after it goes over it. */
function covered(cover: Cover, n: number, sheet: Sheet): boolean {
    const a = boundsOf(cover.items[n], sheet);
    return cover.items.slice(n + 1).some((other) => {
        const b = boundsOf(other, sheet);
        return a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
    });
}

const inkOf = (color: string) => rgb(color).map((v) => Math.round((v / 255) * 1000) / 1000);

function marksOf(item: TextItem, sheet: Sheet, info: Pick<PaintInfo, "book">): PrintMark[] {
    const turn = turnOf(sheet, item.panel) + (item.turn ?? 0);
    const [mx, my] = toSheet(sheet, item.panel, [item.x, item.y]);
    return linesOf(item, sheet, info.book)
        .lines.lines.filter((line) => line.text.trim())
        .map((line) => {
            const [x, y] = turned([line.x, line.y], turn);
            return {
                kind: "text",
                text: line.text,
                font: item.font,
                bold: !!item.bold,
                italic: !!item.italic,
                size: line.size / PT,
                x: mx + x,
                y: my + y,
                turn,
                color: inkOf(item.color),
                at: letterPlaces(item, line),
            };
        });
}

/** What can go as letters and bars, and the items it is made of. */
export async function apart(cover: Cover, sheet: Sheet, info: Pick<PaintInfo, "book">): Promise<{ over: PrintMark[]; without: Set<string> }> {
    const fonts = new Map<string, { family: string; bold: boolean; italic: boolean }>();
    const styleOf = (i: TextItem) => `${i.font}|${!!i.bold}|${!!i.italic}`;
    for (const item of cover.items) if (item.kind === "text") fonts.set(styleOf(item), { family: item.font, bold: !!item.bold, italic: !!item.italic });
    const ready = await api.fontsForPrint([...fonts.values()]);
    const usable = new Map([...fonts.keys()].map((key, i) => [key, ready[i]]));

    const over: PrintMark[] = [];
    const without = new Set<string>();
    cover.items.forEach((item, n) => {
        if (!sheet.panels[item.panel] || (item.opacity ?? 1) < 1 || covered(cover, n, sheet)) return;
        if (item.kind === "text") {
            const { lines, hint } = linesOf(item, sheet, info.book);
            if (hint || isFoil(item.color) || !usable.get(styleOf(item)) || !lines.lines.every((l) => WRITABLE.test(l.text))) return;
            over.push(...marksOf(item, sheet, info));
            // The shadow stays in the picture, with the letters that make it.
            if (!item.shadow) without.add(item.id);
        } else if (item.kind === "barcode") {
            const code = barsOf(item);
            if (!code) return;
            const [x, y] = toSheet(sheet, item.panel, [item.x, item.y]);
            over.push({ kind: "bars", bars: code.bars, x, y, turn: turnOf(sheet, item.panel) + (item.turn ?? 0), color: [0, 0, 0] });
            without.add(item.id);
        }
    });
    return { over, without };
}

async function jpeg(canvas: HTMLCanvasElement, quality: number): Promise<Uint8Array> {
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
    if (!blob) throw new Error(t("The picture is too big."));
    canvas.width = 0;
    return new Uint8Array(await blob.arrayBuffer());
}

/** Asks where to save it. Null when the user cancels. */
export async function savePrintPdf(cover: Cover, sheet: Sheet, info: Pick<PaintInfo, "book" | "pictures">): Promise<string | null> {
    const { over, without } = await apart(cover, sheet, info);
    const canvas = drawCover(cover, sheet, { ...info, k: PRINT, hints: false, once: true, without });
    const size: [number, number] = [canvas.width, canvas.height];
    const picture = await jpeg(canvas, 0.95);
    const { back, front, spine, flapBack, flapFront } = sheet.panels;
    const folds = [flapBack && back!.x, spine!.x, front!.x, flapFront?.x].filter((x): x is number => x !== undefined);
    const about: PrintSheet = {
        title: info.book.title,
        author: info.book.author,
        width: sheet.width,
        height: sheet.height,
        bleed: sheet.bleed,
        folds,
        marks: cover.marks,
        over,
    };
    return api.exportCover(about, picture, size);
}

/** The front alone, as a JPEG. */
export async function frontPicture(cover: Cover, sheet: Sheet, info: Pick<PaintInfo, "book" | "pictures">, height: number, quality: number): Promise<Uint8Array> {
    const front = sheet.panels.front!;
    return jpeg(drawCover(cover, sheet, { ...info, k: height / front.h, hints: false, once: true }, front), quality);
}
