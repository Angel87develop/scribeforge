/// What the printer, or who buys the book, would complain about.

import { tn, t } from "../../../shared/i18n";
import { linesOf, placeOf } from "../engine/paint";
import { checkIsbn } from "./ean";
import { round, wordsOf, type BookNames, type Cover, type CoverItem, type CoverPicture, type TextItem } from "./model";
import { roomOf, SAFE, THIN_SPINE, turned, type Sheet } from "./sheet";

export interface Trouble {
    /** What it is about, or nothing for the whole book. */
    item?: string;
    text: string;
}

/** Points in each inch; below this a picture looks blurred on paper. */
const ENOUGH = 200;

export function dotsOf(picture: { width: number; height: number }, what: CoverPicture, w: number, h: number): number {
    return Math.round(picture.width / (placeOf(picture, what, w, h).w / 25.4));
}

const short = (text: string) => {
    const line = text.replace(/\s+/g, " ").trim();
    return line.length > 34 ? `${line.slice(0, 32)}…` : line;
};

/** How an item is called in the lists. */
export function nameOf(item: CoverItem, book: BookNames, ornament: (id: string) => string): string {
    if (item.kind === "text") return short(wordsOf(item, book).words);
    if (item.kind === "barcode") return t("ISBN code");
    if (item.kind === "picture") return t("Picture");
    return item.shape.startsWith("ornament:") ? ornament(item.shape.slice("ornament:".length)) : t(SHAPE_NAMES[item.shape] ?? "Shape");
}

export const SHAPE_NAMES: Record<string, string> = {
    box: "Rectangle",
    round: "Oval",
    label: "Label",
    seal: "Seal",
    line: "Line",
    frame: "Frame",
    double: "Double frame",
    corners: "Corners",
};

/** How far the letters are from the edges of their panel: less than nothing
 *  when they go out. */
function roomAround(item: TextItem, sheet: Sheet, book: BookNames): number {
    const { lines } = linesOf(item, sheet, book);
    const { w, h } = roomOf(sheet, item.panel);
    let least = Infinity;
    for (const line of lines.lines) {
        if (!line.text.trim()) continue;
        for (const corner of [
            [line.x, line.y - line.size * 0.7],
            [line.x + line.width, line.y - line.size * 0.7],
            [line.x, line.y],
            [line.x + line.width, line.y],
        ] as [number, number][]) {
            const [x, y] = turned(corner, item.turn ?? 0);
            least = Math.min(least, w / 2 - Math.abs(item.x + x));
            // Across the spine it has its own room.
            if (item.panel !== "spine") least = Math.min(least, h / 2 - Math.abs(item.y + y));
        }
    }
    return least;
}

export function troublesOf(cover: Cover, sheet: Sheet, book: BookNames, pictures: ReadonlyMap<string, ImageBitmap>): Trouble[] {
    const found: Trouble[] = [];
    const blurred = (what: CoverPicture, w: number, h: number, item?: string) => {
        const picture = pictures.get(what.asset);
        const dots = picture && dotsOf(picture, what, w, h);
        if (dots && dots < ENOUGH) found.push({ item, text: t("The picture has {n} points per inch: printed, it will look blurred. 300 is the best.", { n: dots }) });
    };
    const { picture, frontOnly } = cover.ground;
    if (picture?.asset) blurred(picture, frontOnly ? sheet.page.w + sheet.bleed : sheet.width, sheet.height);

    const thin = sheet.spine < THIN_SPINE;
    let onSpine = false;
    for (const item of cover.items) {
        if (!sheet.panels[item.panel]) continue;
        if (item.kind === "picture") blurred(item, item.w, item.h, item.id);
        else if (item.kind === "barcode") {
            const state = checkIsbn(item.isbn);
            if (state === "wrong") found.push({ item: item.id, text: t("This ISBN is not right: check its digits.") });
            else if (state === "short") found.push({ item: item.id, text: t("The ISBN is not complete.") });
        } else if (item.kind === "text") {
            const { lines, hint } = linesOf(item, sheet, book);
            if (hint || !lines.lines.length) continue;
            const name = short(wordsOf(item, book).words);
            if (item.panel === "spine") onSpine = true;
            // Nothing fits in a thin spine: it is said only once.
            if (item.panel === "spine" && thin) continue;
            if (lines.over) found.push({ item: item.id, text: t("“{text}” does not fit in its box.", { text: name }) });
            const room = roomAround(item, sheet, book);
            if (room < SAFE - 0.05) found.push({ item: item.id, text: t("“{text}” is too close to the edge: the cut could take some of it.", { text: name }) });
        }
    }
    if (onSpine && thin) found.push({ text: t("The spine is {n} mm wide. Below {least} mm, printers do not want letters on it.", { n: round(sheet.spine, 1), least: THIN_SPINE }) });
    return found;
}

/** What the sheet measures, for the printer. */
export const measures = (sheet: Sheet, pages: number) => ({
    pages: tn(pages, "{n} page", "{n} pages"),
    spine: t("Spine: {n} mm", { n: round(sheet.spine, 1) }),
    sheet: t("Sheet: {w} × {h} mm", { w: round(sheet.width, 1), h: round(sheet.height, 1) }),
});
