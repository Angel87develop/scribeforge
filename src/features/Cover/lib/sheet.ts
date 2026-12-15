/// The sheet that goes around the book: where each part of it is, and how
/// wide the spine has to be. In millimetres, from its top left corner.
///
///   flap | back | spine | front | flap, with what goes beyond the cut around.

import type { Cover, Panel } from "./model";

export interface Box {
    x: number;
    y: number;
    w: number;
    h: number;
}

export interface Sheet {
    width: number;
    height: number;
    bleed: number;
    /** Size of the page. */
    page: { w: number; h: number };
    spine: number;
    panels: Partial<Record<Panel, Box>>;
    /** How the spine is turned, in degrees. */
    spineTurn: number;
}

/** How thick 100 pages (50 leaves) are. The ones of the usual printers; the
 *  user can write the one of theirs. */
export const PAPERS: { id: Cover["paper"]; name: string; thickness: number }[] = [
    { id: "cream", name: "Cream paper", thickness: 6.35 },
    { id: "white", name: "White paper", thickness: 5.72 },
    { id: "coated", name: "Coated paper, for colour", thickness: 5.96 },
];

export const thicknessOf = (cover: Pick<Cover, "paper" | "thickness">) => PAPERS.find((p) => p.id === cover.paper)?.thickness ?? cover.thickness;

/** A leaf has two pages: an odd number of them takes one more. */
export const printedPages = (cover: Pick<Cover, "pages">, pages: number) => Math.ceil((cover.pages ?? pages) / 2) * 2;

export const spineOf = (cover: Pick<Cover, "paper" | "thickness" | "pages">, pages: number) => (printedPages(cover, pages) * thicknessOf(cover)) / 100;

/** Below this, the printers do not want letters on the spine. */
export const THIN_SPINE = 5.5;
/** Distance to the cut where nothing important should be. */
export const SAFE = 5;

export function sheetOf(cover: Cover, pages: number): Sheet {
    const { width: w, height: h, bleed, flaps } = cover;
    const spine = spineOf(cover, pages);
    const panels: Sheet["panels"] = {};
    let x = bleed;
    const add = (panel: Panel, width: number) => {
        panels[panel] = { x, y: bleed, w: width, h };
        x += width;
    };
    if (flaps) add("flapBack", flaps);
    add("back", w);
    add("spine", spine);
    add("front", w);
    if (flaps) add("flapFront", flaps);
    return { width: x + bleed, height: h + bleed * 2, bleed, page: { w, h }, spine, panels, spineTurn: cover.spineUp ? -90 : 90 };
}

/** The room of a panel as its items see it: the spine is lying down. */
export function roomOf(sheet: Sheet, panel: Panel): { w: number; h: number } {
    const box = sheet.panels[panel];
    if (!box) return { w: 0, h: 0 };
    return panel === "spine" ? { w: box.h, h: box.w } : { w: box.w, h: box.h };
}

export type Point = [x: number, y: number];

const turned = ([x, y]: Point, degrees: number): Point => {
    const a = (degrees * Math.PI) / 180;
    const [cos, sin] = [Math.cos(a), Math.sin(a)];
    return [x * cos - y * sin, x * sin + y * cos];
};

export const turnOf = (sheet: Sheet, panel: Panel) => (panel === "spine" ? sheet.spineTurn : 0);

/** From a place of a panel to the sheet. */
export function toSheet(sheet: Sheet, panel: Panel, at: Point): Point {
    const box = sheet.panels[panel] ?? { x: 0, y: 0, w: 0, h: 0 };
    const [x, y] = turned(at, turnOf(sheet, panel));
    return [box.x + box.w / 2 + x, box.y + box.h / 2 + y];
}

export function toPanel(sheet: Sheet, panel: Panel, [x, y]: Point): Point {
    const box = sheet.panels[panel] ?? { x: 0, y: 0, w: 0, h: 0 };
    return turned([x - box.x - box.w / 2, y - box.y - box.h / 2], -turnOf(sheet, panel));
}

/** A distance on the sheet, as the items of a panel see it. */
export const alongPanel = (sheet: Sheet, panel: Panel, by: Point): Point => turned(by, -turnOf(sheet, panel));

export function panelAt(sheet: Sheet, [x]: Point): Panel {
    const entries = Object.entries(sheet.panels) as [Panel, Box][];
    return entries.find(([, box]) => x < box.x + box.w)?.[0] ?? entries[entries.length - 1][0];
}

export { turned };
