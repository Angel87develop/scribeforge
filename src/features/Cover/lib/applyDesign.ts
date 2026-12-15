/// From a design to the texts, the shapes and the background of a cover, for
/// a page of any size, and what changes in all of them at once.

import { artOf } from "../engine/art";
import { fontOf, type FontKind } from "./fonts";
import { BARCODE, barcodeItem, shapeItem, textItem, type Cover, type CoverGround, type CoverItem, type CoverText, type Panel, type ShapeItem, type TextItem } from "./model";

/** What a design is drawn with. Places go from the middle of the panel, in
 *  halves of its width and its height; sizes of letters are for a page of
 *  15 by 21 cm, and follow the one of the book. */
interface Desk {
    w: number;
    h: number;
    colors: string[];
    font: (kind: FontKind) => string;
    text: (field: string, x: number, y: number, w: number, h: number, color: string, rest: Partial<CoverText> & Partial<TextItem>) => TextItem;
    shape: (shape: string, x: number, y: number, w: number, h: number, color: string, rest?: Partial<ShapeItem>) => ShapeItem;
    /** The spine and the back. */
    rest: (look: Rest) => CoverItem[];
}

interface Rest {
    ink: string;
    title: Partial<CoverText>;
    author?: Partial<CoverText>;
    /** Behind the text of the back, when the drawing does not let one read. */
    plate?: string;
    /** How much of the drawing it hides; all of it without this. */
    veil?: number;
    /** The letters on it. */
    plateInk?: string;
    spineInk?: string;
    /** How much of the back the text takes, from 0 to 1. */
    wide?: number;
    /** The texts of the spine go at the top, over what the drawing has free. */
    high?: boolean;
}

export interface Design {
    id: string;
    name: string;
    ground: Pick<CoverGround, "art"> & Partial<CoverGround>;
    items: (d: Desk) => CoverItem[];
}

/** Ornaments by what they are for: the ids are the ones of the scene breaks. */
const ORNAMENTS: Record<string, string> = {
    star: "moon-stars",
    leaves: "olive",
    crown: "printers-flower",
    flourish: "garland",
    diamond: "three-diamonds",
};

export interface PageSize {
    width: number;
    height: number;
}

function deskOf({ width: w, height: h }: PageSize, colors: string[], fonts: readonly string[], ornament: (name: string) => string): Desk {
    const size = Math.min(w / 148, h / 210);
    const font = (kind: FontKind) => fontOf(kind, fonts);
    const at = (panel: Panel, x: number, y: number, pw: number, ph: number) => ({ panel, x: (x * w) / 2, y: (y * h) / 2, w: pw * w, h: ph * h });
    const text: Desk["text"] = (field, x, y, tw, th, color, rest) => textItem({ ...at("front", x, y, tw, th), color }, { field, ...rest, size: (rest.size ?? 24) * size });
    const shape: Desk["shape"] = (kind, x, y, sw, sh, color, rest) => {
        const place = { ...at("front", x, y, sw, sh), color };
        // The whole spine, lying down; its painter cuts what is too thick.
        if (rest?.panel === "spine") return shapeItem({ ...place, panel: "spine", x: 0, y: 0, w: h + 20, h: 200 }, kind, { ...rest, w: h + 20, h: 200, locked: true });
        return shapeItem(place, kind.startsWith("ornament:") ? `ornament:${ornament(kind.slice(9))}` : kind, rest);
    };
    return {
        w,
        h,
        colors,
        font,
        text,
        shape,
        rest: ({ ink, title, author = title, plate, veil, plateInk = ink, spineInk = ink, wide = 0.74, high }) => {
            const blurb = { w: w * wide, h: h * 0.46, y: -h * 0.12 };
            const back: CoverItem[] = [];
            if (plate) back.push(shapeItem({ panel: "back", x: 0, y: blurb.y, w: blurb.w + 14, h: blurb.h + 14, color: plate }, "box", { opacity: veil }));
            back.push(
                textItem({ panel: "back", x: 0, ...blurb, color: plateInk }, { field: "blurb", font: font("book"), size: 11.5 * size, align: "left", valign: "middle", leading: 1.42 }),
                barcodeItem({ panel: "back", x: w / 2 - 12 - BARCODE.w / 2, y: h / 2 - 12 - BARCODE.h / 2, ...BARCODE, color: "#000000" }),
            );
            const along = { panel: "spine" as const, y: 0, h: 14, color: spineInk };
            return [
                ...back,
                textItem({ ...along, x: high ? h / 2 - 12 - h * 0.12 : -h / 2 + 12 + h * 0.15, w: h * (high ? 0.24 : 0.3) }, { field: "author", ...author, size: 14, align: high ? "right" : "left", fit: "fit" }),
                textItem({ ...along, x: h * (high ? 0.02 : 0.13), w: h * (high ? 0.4 : 0.48) }, { field: "title", ...title, size: 21, leading: 1, fit: "fit", align: high ? "right" : "center" }),
            ];
        },
    };
}

/** Puts behind what has to be behind: a colour for the whole spine. */
const order = (items: CoverItem[]) => {
    const behind = items.filter((i) => i.kind === "shape" && i.panel === "spine");
    return [...behind, ...items.filter((i) => !behind.includes(i))];
};

export function itemsOf(design: Design, page: PageSize, colors: string[], fonts: readonly string[], ornament: (name: string) => string = (name) => ORNAMENTS[name] ?? name): CoverItem[] {
    return order(design.items(deskOf(page, colors, fonts, ornament)));
}

const START: Omit<Cover, "design" | "width" | "height" | "ground" | "items"> = {
    paper: "cream",
    thickness: 6,
    bleed: 3,
    flaps: 0,
    spineUp: true,
    marks: false,
};

/** The cover with another design: what was written, the paper and what the
 *  user added stay. */
export function withDesign(design: Design, page: PageSize, fonts: readonly string[], old?: Cover | null): Cover {
    const colors = design.ground.colors ?? artOf(design.ground.art)?.palettes[0] ?? ["#ffffff"];
    const picture = design.ground.picture && old?.ground.picture ? { ...design.ground.picture, ...old.ground.picture } : design.ground.picture;
    const ground: CoverGround = { seed: 1, scale: 1, grain: 0, ...design.ground, colors: [...colors], picture };
    let items = itemsOf(design, page, colors, fonts);
    if (old?.flaps) items.push(...flapItems(items, page, old.flaps, "flapFront"), ...flapItems(items, page, old.flaps, "flapBack"));
    if (old) {
        const written = (field: string | undefined, panel: Panel) => old.items.find((i): i is TextItem => i.kind === "text" && !!i.text.trim() && i.field === field && i.panel === panel);
        const isbn = old.items.find((i) => i.kind === "barcode")?.isbn ?? "";
        items = items.map((item) => {
            if (item.kind === "barcode") return { ...item, isbn };
            if (item.kind !== "text") return item;
            const was = written(item.field, item.panel);
            return was ? { ...item, text: was.text } : item;
        });
        items.push(...old.items.filter((i) => i.own));
    }
    const { paper, thickness, pages, bleed, flaps, spineUp, marks } = old ?? { ...START, pages: undefined };
    return { paper, thickness, pages, bleed, flaps, spineUp, marks, design: design.id, width: page.width, height: page.height, ground, items };
}

/** What a flap begins with: some lines about the author, or a sentence. */
export function flapItems(items: readonly CoverItem[], { height: h }: PageSize, wide: number, panel: "flapFront" | "flapBack"): CoverItem[] {
    const blurb = items.find((i): i is TextItem => i.kind === "text" && i.field === "blurb");
    const base = blurb ?? { color: "#000000", font: "Georgia", size: 11 };
    // Over a drawing it needs the same box as the back.
    const plate = items.find((i) => i.kind === "shape" && i.panel === "back" && i.shape === "box" && i.x === blurb?.x && i.y === blurb.y);
    const field = panel === "flapFront" ? "about" : "quote";
    const box = { panel, x: 0, y: -h * 0.06, w: Math.max(20, wide - 18), h: h * 0.5, color: base.color };
    const text = textItem(box, { field, font: base.font, size: base.size * 0.9, align: panel === "flapFront" ? "left" : "center", leading: 1.42, italic: panel === "flapBack" });
    return plate ? [shapeItem({ ...box, w: box.w + 8, h: box.h + 10, color: plate.color }, "box", { opacity: plate.opacity }), text] : [text];
}

/** The same cover with other colours: what had one of the old ones takes the
 *  one that is now in its place. */
export function recolor(cover: Cover, colors: string[]): Cover {
    const from = cover.ground.colors;
    const items = cover.items.map((item) => {
        const n = from.indexOf(item.color);
        return n >= 0 && colors[n] ? { ...item, color: colors[n] } : item;
    });
    return { ...cover, items, ground: { ...cover.ground, colors } };
}
