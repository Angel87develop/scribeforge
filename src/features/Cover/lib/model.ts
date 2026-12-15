/// The cover and what is on it, with the usual values.

import { t } from "../../../shared/i18n";
import type { BarcodeItem, Cover, CoverItem, CoverText, Panel, PictureItem, ShapeItem, TextItem } from "../../../shared/ipc";

export type { BarcodeItem, Cover, CoverGround, CoverItem, CoverPicture, CoverShape, CoverText, Panel, PictureItem, ShapeItem, TextItem } from "../../../shared/ipc";

export const PT = 25.4 / 72;

export const PANELS: { id: Panel; name: string }[] = [
    { id: "front", name: "Front" },
    { id: "spine", name: "Spine" },
    { id: "back", name: "Back" },
    { id: "flapFront", name: "Front flap" },
    { id: "flapBack", name: "Back flap" },
];

/** What each text of a design says. The title and the author come from the
 *  book; the others show this until they are written, and are not printed. */
export const FIELDS: Record<string, string> = {
    title: "Title",
    subtitle: "Subtitle",
    author: "Author",
    quote: "A line that makes one open it",
    blurb: "Write here what the book is about. Two or three short paragraphs are enough: who the story is about, what they want and what stands in their way.",
    about: "A few lines about the author.",
    label: "A novel",
};

/** How the book and its author are called. */
export interface BookNames {
    title: string;
    author: string;
}

/** What a text says. A hint is what could be there: it is not printed. */
export function wordsOf({ text, field }: Pick<CoverText, "text" | "field">, book: BookNames): { words: string; hint: boolean } {
    if (text.trim()) return { words: text, hint: false };
    const own = field === "title" ? book.title : field === "author" ? book.author : "";
    if (own.trim()) return { words: own, hint: false };
    return { words: field && FIELDS[field] ? t(FIELDS[field]) : t("Text"), hint: true };
}

interface Place {
    panel: Panel;
    x: number;
    y: number;
    w: number;
    h: number;
    color: string;
}

const id = () => crypto.randomUUID();

export const TEXT: CoverText = { text: "", font: "Georgia", size: 24, align: "center", valign: "middle", leading: 1.15, spacing: 0, fit: "fit" };

export const textItem = (place: Place, text: Partial<CoverText> & Partial<TextItem>): TextItem => ({ ...TEXT, id: id(), kind: "text", ...place, ...text });

export const shapeItem = (place: Place, shape: string, rest: Partial<ShapeItem> = {}): ShapeItem => ({ id: id(), kind: "shape", ...place, shape, ...rest });

export const pictureItem = (place: Place, asset: string, rest: Partial<PictureItem> = {}): PictureItem => ({ id: id(), kind: "picture", ...place, asset, zoom: 1, dx: 0, dy: 0, ...rest });

export const barcodeItem = (place: Place, isbn = ""): BarcodeItem => ({ id: id(), kind: "barcode", ...place, isbn });

/** The ISBN with its white box. */
export const BARCODE = { w: 42, h: 28 };

export const changeItem = (cover: Cover, itemId: string, patch: Partial<CoverItem>): Cover => ({
    ...cover,
    items: cover.items.map((item) => (item.id === itemId ? ({ ...item, ...patch } as CoverItem) : item)),
});

/** The same cover for pages of another size: everything keeps its place. */
export function fitTo(cover: Cover, width: number, height: number): Cover {
    if (Math.abs(cover.width - width) < 0.05 && Math.abs(cover.height - height) < 0.05) return cover;
    const kx = width / cover.width;
    const ky = height / cover.height;
    const k = Math.min(kx, ky);
    const items = cover.items.map((item): CoverItem => {
        // Along the spine goes the height of the page; across it, its
        // thickness, which does not depend on the page.
        const spine = item.panel === "spine";
        const flap = item.panel.startsWith("flap");
        const [x, y] = spine ? [ky, 1] : [flap ? 1 : kx, ky];
        const place = { x: item.x * x, y: item.y * y, w: item.w * x, h: item.h * y };
        if (item.kind === "text") return { ...item, ...place, size: round(item.size * (spine ? 1 : k), 2) };
        if (item.kind === "barcode") return { ...item, x: place.x, y: place.y };
        if (item.kind === "shape" && item.shape.startsWith("ornament:")) return { ...item, ...place, w: item.w * k, h: item.h * k };
        return { ...item, ...place };
    });
    return { ...cover, width, height, items };
}

export const round = (v: number, decimals = 2) => Math.round(v * 10 ** decimals) / 10 ** decimals;
