/// Moving, resizing and turning what is on the cover, and the lines it stops
/// at. Places are in millimetres on the sheet.

import { round, type Cover, type CoverItem } from "./model";
import { alongPanel, panelAt, roomOf, SAFE, toPanel, toSheet, turned, turnOf, type Point, type Sheet } from "./sheet";

/** A line where something stopped: across (`x`) or along the sheet. */
export interface Guide {
    axis: "x" | "y";
    at: number;
}

const isWhole = (turn: number) => Math.abs(turn % 90) < 0.01;

/** Half of the box that a turned item takes on its panel. */
function halves({ w, h, turn = 0 }: Pick<CoverItem, "w" | "h" | "turn">): [number, number] {
    const a = (turn * Math.PI) / 180;
    const [c, s] = [Math.abs(Math.cos(a)), Math.abs(Math.sin(a))];
    return [(w * c + h * s) / 2, (w * s + h * c) / 2];
}

/** What an item can stop at on its panel: the middle, where the letters are
 *  safe, the edges and the other items. */
function stops(cover: Cover, sheet: Sheet, item: CoverItem): { x: number[]; y: number[] } {
    const { w, h } = roomOf(sheet, item.panel);
    const edges = (size: number) => [0, -size / 2, size / 2, ...(size > SAFE * 6 ? [-size / 2 + SAFE, size / 2 - SAFE, -size / 2 + SAFE * 2, size / 2 - SAFE * 2] : [])];
    const at = { x: edges(w), y: edges(h) };
    for (const other of cover.items) {
        if (other.id === item.id || other.panel !== item.panel || !isWhole(other.turn ?? 0)) continue;
        const [hw, hh] = halves(other);
        // A colour for the whole panel is not something to stop at.
        if (hw * 2 >= w && hh * 2 >= h) continue;
        at.x.push(other.x, other.x - hw, other.x + hw);
        at.y.push(other.y, other.y - hh, other.y + hh);
    }
    return at;
}

function nearest(edges: number[], lines: number[], reach: number): { by: number; at: number } | null {
    let best: { by: number; at: number } | null = null;
    for (const edge of edges)
        for (const at of lines) {
            const by = at - edge;
            if (Math.abs(by) <= reach && (!best || Math.abs(by) < Math.abs(best.by) - 1e-6)) best = { by, at };
        }
    return best;
}

/** A line of a panel, on the sheet. */
function guideOf(sheet: Sheet, item: CoverItem, axis: "x" | "y", at: number): Guide {
    const [x, y] = toSheet(sheet, item.panel, axis === "x" ? [at, 0] : [0, at]);
    const lying = Math.abs(turnOf(sheet, item.panel)) === 90;
    const across = (axis === "x") !== lying;
    return across ? { axis: "x", at: x } : { axis: "y", at: y };
}

/** An item taken to another place: `by` is how far from where it was.
 *  `reach` is how close a line has to be to stop at it; 0 for none. */
export function moved(cover: Cover, sheet: Sheet, from: CoverItem, by: Point, reach: number): { item: CoverItem; guides: Guide[] } {
    const start = toSheet(sheet, from.panel, [from.x, from.y]);
    const at: Point = [start[0] + by[0], start[1] + by[1]];
    const panel = panelAt(sheet, at);
    const [x, y] = toPanel(sheet, panel, at);
    const item: CoverItem = { ...from, panel, x, y };
    const guides: Guide[] = [];
    if (reach > 0) {
        const lines = stops(cover, sheet, item);
        const [hw, hh] = halves(item);
        // The middle of the panel goes before everything else.
        const sx = nearest([x], [0], reach) ?? nearest([x, x - hw, x + hw], lines.x, reach);
        const sy = nearest([y], [0], reach) ?? nearest([y, y - hh, y + hh], lines.y, reach);
        if (sx) {
            item.x += sx.by;
            guides.push(guideOf(sheet, item, "x", sx.at));
        }
        if (sy) {
            item.y += sy.by;
            guides.push(guideOf(sheet, item, "y", sy.at));
        }
    }
    return { item: { ...item, x: round(item.x, 3), y: round(item.y, 3) }, guides };
}

/** Where a handle is, from the middle: -1, 0 or 1 in each way. */
export type Handle = [x: -1 | 0 | 1, y: -1 | 0 | 1];

/** These always keep their shape. */
const isRigid = (item: CoverItem) => item.kind === "barcode" || (item.kind === "shape" && (item.shape.startsWith("ornament:") || item.shape === "seal"));

/** Pulls a handle; the one in front stays in its place. */
export function resized(sheet: Sheet, from: CoverItem, [hx, hy]: Handle, by: Point, keep: boolean): CoverItem {
    const own = turned(alongPanel(sheet, from.panel, by), -(from.turn ?? 0));
    const least = 2;
    let w = Math.max(least, from.w + own[0] * hx);
    let h = Math.max(least, from.h + own[1] * hy);
    let grown = 1;
    if (hx && hy && (isRigid(from) || keep || from.kind === "text")) {
        // By the diagonal, so it follows the pointer.
        const long = Math.hypot(from.w, from.h);
        grown = Math.max(least / Math.min(from.w, from.h), 1 + (own[0] * hx * from.w + own[1] * hy * from.h) / (long * long));
        [w, h] = [from.w * grown, from.h * grown];
    } else if (isRigid(from)) {
        grown = hx ? w / from.w : h / from.h;
        [w, h] = [from.w * grown, from.h * grown];
    }
    const shift = turned([((w - from.w) * hx) / 2, ((h - from.h) * hy) / 2], from.turn ?? 0);
    const next = { ...from, w: round(w, 3), h: round(h, 3), x: round(from.x + shift[0], 3), y: round(from.y + shift[1], 3) };
    // By a corner, the letters grow with their box.
    if (next.kind === "text" && hx && hy) next.size = round(Math.max(4, next.size * grown), 1);
    return next;
}

/** Turned towards a place of the sheet. It stops at each quarter, or at each
 *  15 degrees with `steps`. */
export function turnedTo(sheet: Sheet, from: CoverItem, at: Point, steps: boolean): CoverItem {
    const [mx, my] = toSheet(sheet, from.panel, [from.x, from.y]);
    let turn = (Math.atan2(at[1] - my, at[0] - mx) * 180) / Math.PI + 90 - turnOf(sheet, from.panel);
    turn = ((((turn + 180) % 360) + 360) % 360) - 180;
    if (steps) turn = Math.round(turn / 15) * 15;
    else if (Math.abs(turn - Math.round(turn / 90) * 90) < 2.5) turn = Math.round(turn / 90) * 90;
    return { ...from, turn: round(turn, 1) };
}

/** What is under a place of the sheet, from the top one. */
export function itemAt(cover: Cover, sheet: Sheet, at: Point, reach: number): CoverItem | null {
    for (let i = cover.items.length - 1; i >= 0; i--) {
        const item = cover.items[i];
        if (item.locked || !sheet.panels[item.panel]) continue;
        const [x, y] = toPanel(sheet, item.panel, at);
        const [dx, dy] = turned([x - item.x, y - item.y], -(item.turn ?? 0));
        const [hw, hh] = [item.w / 2 + reach, item.h / 2 + reach];
        if (Math.abs(dx) > hw || Math.abs(dy) > hh) continue;
        // A frame is only its line: what is inside can be picked.
        const open = item.kind === "shape" && (["frame", "double", "corners"].includes(item.shape) || (!!item.line && item.shape !== "line"));
        const thick = reach * 1.6 + 2;
        if (open && Math.abs(dx) < item.w / 2 - thick && Math.abs(dy) < item.h / 2 - thick) continue;
        // Nothing can be picked through another part of the sheet.
        if (item.panel === "spine" && panelAt(sheet, at) !== "spine") continue;
        return item;
    }
    return null;
}
