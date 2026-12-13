/// The things that can be pinned around the cards: how each one is when it is
/// new, and the colours, shapes and palettes to choose from.

import type { ItemContent, ItemOf } from "../../../shared/ipc";
import { t } from "../../../shared/i18n";

export type NewItem = "note" | "text" | "quote" | "tasks" | "palette" | "shape";

export interface Size {
    w: number;
    h: number;
}

/** Smallest size of each kind. */
export const LEAST: Record<ItemContent["kind"], Size> = {
    note: { w: 90, h: 60 },
    text: { w: 40, h: 24 },
    quote: { w: 150, h: 70 },
    tasks: { w: 160, h: 90 },
    palette: { w: 120, h: 70 },
    shape: { w: 24, h: 24 },
    image: { w: 24, h: 24 },
    drawing: { w: 6, h: 6 },
    document: { w: 150, h: 60 },
};

export const DOCUMENT_SIZE: Size = { w: 200, h: 96 };
/** Width of a new picture. */
export const IMAGE_SIDE = 220;

export const NOTE_COLORS = ["#fdf3a7", "#ffd9a8", "#f9c6cf", "#d9cdf2", "#bfe0f5", "#c5e6c3", "#fffdf6", "#3b3833"];
export const INK_COLORS = ["", "#c2475a", "#c7773b", "#c9981f", "#3f8f6b", "#2f86c1", "#8e6fbf", "#7a7266"];
export const PEN_SIZES = [2, 4, 8];
export const TEXT_SIZES = [14, 18, 24, 34, 48, 68];

export interface ShapeKind {
    id: string;
    name: string;
    size: Size;
}

export const SHAPES: ShapeKind[] = [
    { id: "rectangle", name: "Rectangle", size: { w: 180, h: 120 } },
    { id: "rounded", name: "Rounded rectangle", size: { w: 180, h: 120 } },
    { id: "ellipse", name: "Ellipse", size: { w: 170, h: 130 } },
    { id: "diamond", name: "Diamond", size: { w: 160, h: 140 } },
    { id: "triangle", name: "Triangle", size: { w: 160, h: 140 } },
    { id: "heart", name: "Heart", size: { w: 130, h: 120 } },
    { id: "star", name: "Star", size: { w: 140, h: 134 } },
    { id: "shield", name: "Shield", size: { w: 120, h: 140 } },
];

/** Outlines in a box of 100 × 100; the first three are drawn by CSS. */
export const SHAPE_PATHS: Record<string, string> = {
    diamond: "M50 1L99 50L50 99L1 50Z",
    triangle: "M50 2L99 98L1 98Z",
    heart: "M50 97C18 72 2 54 2 30C2 13 15 3 28 3C38 3 46 8 50 17C54 8 62 3 72 3C85 3 98 13 98 30C98 54 82 72 50 97Z",
    star: "M50 2L64.5 34.5L99 38.5L73.5 62.5L80.5 97.5L50 80L19.5 97.5L26.5 62.5L1 38.5L35.5 34.5Z",
    shield: "M50 2C62 10 79 15 97 16C98 54 84 82 50 98C16 82 2 54 3 16C21 15 38 10 50 2Z",
};

export interface Palette {
    name: string;
    colors: string[];
}

export const PALETTES: Palette[] = [
    { name: "Dark fantasy", colors: ["#1b0a2a", "#45126b", "#7a1f8f", "#b877f2", "#e5d1fb"] },
    { name: "Ancient magic", colors: ["#1e3a22", "#2f6a2b", "#cdb03c", "#85691b", "#3a2c05"] },
    { name: "Blood and roses", colors: ["#1a0205", "#7d0410", "#b80c36", "#eb97a4", "#fde9e7"] },
    { name: "Midnight ink", colors: ["#0c0e22", "#1c1a44", "#2a3a8c", "#5b78d6", "#e9eefc"] },
    { name: "Haunted manor", colors: ["#1b1c1e", "#3a2a4a", "#664b7c", "#a89bb5", "#e6def0"] },
    { name: "Dragon fire", colors: ["#1b0403", "#73120a", "#c92d12", "#f08a1d", "#fdeedd"] },
    { name: "Elven forest", colors: ["#0c2312", "#24582f", "#4d9a5c", "#a5dfa6", "#effbef"] },
    { name: "Forbidden tome", colors: ["#26150c", "#563117", "#8b5a2b", "#cfae3b", "#f1e5cf"] },
    { name: "Storm and sea", colors: ["#0a131c", "#1c3c5c", "#2f6f9f", "#78b4da", "#d7ecf7"] },
    { name: "Cursed gold", colors: ["#1a1403", "#4b3b06", "#8a6f15", "#cdb13a", "#fdf8dc"] },
    { name: "Winter court", colors: ["#16202b", "#4b6477", "#8fb0c2", "#cfe0e8", "#f7fafb"] },
    { name: "Autumn letters", colors: ["#33130d", "#7a2f1c", "#b7652a", "#dfa257", "#f5e6cd"] },
];

/** A new item and its usual size. `variant` is the shape or the palette. */
export function fresh(kind: NewItem, variant = 0): { content: ItemContent; size: Size } {
    switch (kind) {
        case "note":
            return { content: { kind, text: "", color: NOTE_COLORS[0] }, size: { w: 190, h: 150 } };
        case "text":
            return { content: { kind, text: "", color: "", size: TEXT_SIZES[2] }, size: { w: 220, h: 40 } };
        case "quote":
            return { content: { kind, text: "", author: "", design: "classic" }, size: { w: 270, h: 130 } };
        case "tasks":
            return { content: { kind, title: t("To do"), tasks: [{ text: "", done: false }] }, size: { w: 230, h: 170 } };
        case "palette": {
            const p = PALETTES[variant];
            return { content: { kind, title: t(p.name), colors: [...p.colors] }, size: { w: 270, h: 96 } };
        }
        case "shape": {
            const s = SHAPES[variant];
            return { content: { kind, shape: s.id, text: "", color: "", filled: false }, size: s.size };
        }
    }
}

/** Kinds that keep their proportions when their size changes. */
export const keepsRatio = (i: { kind: string }) => i.kind === "image" || i.kind === "drawing";

/** Whether dark letters can be read on a colour. */
export function isLight(hex: string): boolean {
    const n = parseInt(hex.slice(1), 16);
    if (hex.length !== 7 || Number.isNaN(n)) return true;
    return 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255) > 140;
}

/** Distance from a point to a pen stroke, in pixels of the map. */
export function distanceToStroke(d: ItemOf<"drawing">, x: number, y: number): number {
    let best = Infinity;
    const at = (i: number) => [d.x + d.points[i] * d.width, d.y + d.points[i + 1] * d.height];
    for (let i = 0; i + 1 < d.points.length; i += 2) {
        const [ax, ay] = at(i);
        const [bx, by] = i + 3 < d.points.length ? at(i + 2) : [ax, ay];
        const len = (bx - ax) ** 2 + (by - ay) ** 2;
        const k = len ? Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / len)) : 0;
        best = Math.min(best, Math.hypot(x - ax - k * (bx - ax), y - ay - k * (by - ay)));
    }
    return best;
}

/** A pen stroke made into an item. `points` are x and y on the map. */
export function strokeItem(points: number[], color: string, size: number): ItemOf<"drawing"> {
    const xs = points.filter((_, i) => i % 2 === 0);
    const ys = points.filter((_, i) => i % 2 === 1);
    const x = Math.min(...xs);
    const y = Math.min(...ys);
    const width = Math.max(LEAST.drawing.w, Math.max(...xs) - x);
    const height = Math.max(LEAST.drawing.h, Math.max(...ys) - y);
    const short = (v: number) => Math.round(v * 1e4) / 1e4;
    return {
        kind: "drawing",
        id: crypto.randomUUID(),
        x,
        y,
        width,
        height,
        color,
        size,
        points: points.map((v, i) => (i % 2 ? short((v - y) / height) : short((v - x) / width))),
    };
}
