/// Draws the cover on a canvas: the same for the screen, the small pictures of
/// the designs, the e-book and the printer. Contexts are in millimetres, from
/// the top left corner of the sheet.

import { rng } from "../../World Map/engine/random";
import { findDesign } from "../../Scene Breaks/designs";
import { ean13, MODULES, thirteen } from "../lib/ean";
import { wordsOf, type BarcodeItem, type BookNames, type Cover, type CoverItem, type CoverPicture, type ShapeItem, type TextItem } from "../lib/model";
import { toSheet, turnOf, type Box, type Sheet } from "../lib/sheet";
import { paintArt } from "./art";
import { flat, paintOf } from "./color";
import { drawLines, layOut, type Laid } from "./text";

type Ctx = CanvasRenderingContext2D;

export interface PaintInfo {
    book: BookNames;
    /** The pictures of the project that the cover uses. */
    pictures: ReadonlyMap<string, ImageBitmap>;
    /** Pixels per millimetre. */
    k: number;
    /** The ones of the drawing behind, when it does not need as many. */
    artK?: number;
    /** It is not going to be drawn again: do not keep its drawing. */
    once?: boolean;
    /** Show what is missing: the texts to be written and the ISBN. */
    hints: boolean;
    /** The texts that go apart, and whether the bars of the ISBN do. */
    without?: ReadonlySet<string>;
}

const canvasOf = (w: number, h: number) => {
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(w));
    canvas.height = Math.max(1, Math.round(h));
    return canvas;
};

// ---- What is behind ---------------------------------------------------------

/** The last drawings, by what they are made with: they take a while. */
const drawn = new Map<string, HTMLCanvasElement>();
const KEPT = 3;

function artOfSheet(cover: Cover, sheet: Sheet, k: number, once = false): HTMLCanvasElement {
    const { art, colors, seed, scale, frontOnly } = cover.ground;
    const key = JSON.stringify([art, colors, seed, scale, frontOnly, sheet.width, sheet.height, sheet.spine, sheet.bleed, cover.flaps, k]);
    let canvas = drawn.get(key);
    if (canvas) drawn.delete(key);
    else {
        canvas = canvasOf(sheet.width * k, sheet.height * k);
        const c = canvas.getContext("2d")!;
        c.scale(k, k);
        paintArt(c, cover, sheet, k);
        if (once) return canvas;
        if (drawn.size >= KEPT) {
            const [oldest] = drawn.keys();
            drawn.delete(oldest);
        }
    }
    drawn.set(key, canvas);
    return canvas;
}

let speckle: HTMLCanvasElement | null = null;

/** The grain of the paper. */
function grain(c: Ctx, sheet: Sheet, k: number, strong: number) {
    if (!speckle) {
        speckle = canvasOf(256, 256);
        const pen = speckle.getContext("2d")!;
        const image = pen.createImageData(256, 256);
        const r = rng(11);
        for (let i = 0; i < image.data.length; i += 4) {
            const v = 128 + (r() + r() + r() - 1.5) * 105;
            image.data.set([v, v, v, 255], i);
        }
        pen.putImageData(image, 0, 0);
    }
    const size = Math.max(1, k * 0.11);
    c.save();
    c.globalCompositeOperation = "overlay";
    c.globalAlpha = strong * 0.6;
    c.scale(size / k, size / k);
    c.fillStyle = c.createPattern(speckle, "repeat")!;
    c.fillRect(0, 0, (sheet.width * k) / size, (sheet.height * k) / size);
    c.restore();
}

const toned = new Map<string, HTMLCanvasElement>();

/** A picture in grey, or between two colours. */
function inTone(picture: ImageBitmap, asset: string, tone: string, [dark, light]: string[]): CanvasImageSource {
    const key = `${asset} ${tone} ${dark} ${light}`;
    let canvas = toned.get(key);
    if (canvas) return canvas;
    const k = Math.min(1, 4096 / Math.max(picture.width, picture.height));
    canvas = canvasOf(picture.width * k, picture.height * k);
    const c = canvas.getContext("2d")!;
    const { width: w, height: h } = canvas;
    const cover = (how: GlobalCompositeOperation, color: string) => {
        c.globalCompositeOperation = how;
        c.fillStyle = color;
        c.fillRect(0, 0, w, h);
    };
    c.drawImage(picture, 0, 0, w, h);
    cover("saturation", "#000000");
    if (tone === "two") {
        cover("multiply", light);
        cover("screen", dark);
    }
    // Blending paints what was empty.
    c.globalCompositeOperation = "destination-in";
    c.drawImage(picture, 0, 0, w, h);
    if (toned.size > 5) toned.delete(toned.keys().next().value!);
    toned.set(key, canvas);
    return canvas;
}

/** A picture that fills a box, with the part of it that was chosen. */
export function placeOf(picture: { width: number; height: number }, { zoom, dx, dy }: CoverPicture, w: number, h: number): Box {
    const k = Math.max(w / picture.width, h / picture.height) * Math.max(1, zoom);
    const [pw, ph] = [picture.width * k, picture.height * k];
    return { w: pw, h: ph, x: (w - pw) / 2 - (dx * (pw - w)) / 2, y: (h - ph) / 2 - (dy * (ph - h)) / 2 };
}

function paintPicture(c: Ctx, what: CoverPicture, box: Box, colors: string[], info: PaintInfo) {
    c.save();
    c.beginPath();
    c.rect(box.x, box.y, box.w, box.h);
    c.clip();
    const picture = info.pictures.get(what.asset);
    if (picture) {
        const at = placeOf(picture, what, box.w, box.h);
        const pair = [flat(colors[0] ?? "#000000"), flat(colors[1] ?? "#ffffff")];
        c.imageSmoothingQuality = "high";
        c.drawImage(what.tone ? inTone(picture, what.asset, what.tone, pair) : picture, box.x + at.x, box.y + at.y, at.w, at.h);
    } else {
        c.fillStyle = "rgba(128,128,128,0.35)";
        c.fillRect(box.x, box.y, box.w, box.h);
    }
    if (what.shade) {
        c.globalAlpha *= what.shade;
        c.fillStyle = flat(colors[0] ?? "#000000");
        c.fillRect(box.x, box.y, box.w, box.h);
    }
    c.restore();
}

function paintGround(c: Ctx, cover: Cover, sheet: Sheet, info: PaintInfo) {
    const { ground } = cover;
    if (ground.art) c.drawImage(artOfSheet(cover, sheet, info.artK ?? info.k, info.once), 0, 0, sheet.width, sheet.height);
    else {
        c.fillStyle = ground.colors[0] ?? "#ffffff";
        c.fillRect(0, 0, sheet.width, sheet.height);
    }
    const { front } = sheet.panels;
    if (ground.picture && front) {
        const whole = { x: 0, y: 0, w: sheet.width, h: sheet.height };
        const only = { x: front.x, y: 0, w: front.w + (sheet.panels.flapFront ? 0 : sheet.bleed), h: sheet.height };
        paintPicture(c, ground.picture, ground.frontOnly ? only : whole, ground.colors, info);
    }
    if (ground.grain > 0) grain(c, sheet, info.k, ground.grain);
}

// ---- What is on it ----------------------------------------------------------

/** The letters of the spine leave a little room at each side of it. */
const SPINE_ROOM = 1.2;

const laid = new Map<string, Laid>();

/** The lines of a text, and whether they are only what could go there. */
export function linesOf(item: TextItem, sheet: Sheet, book: BookNames): { lines: Laid; hint: boolean } {
    const { words, hint } = wordsOf(item, book);
    const h = item.panel === "spine" ? Math.min(item.h, Math.max(1, sheet.spine - SPINE_ROOM * 2)) : item.h;
    const key = JSON.stringify([words, item.w, h, item.font, item.size, item.bold, item.italic, item.caps, item.align, item.valign, item.leading, item.spacing, item.fit]);
    let lines = laid.get(key);
    if (!lines) {
        if (laid.size > 400) laid.clear();
        laid.set(key, (lines = layOut(item, words, item.w, h)));
    }
    return { lines, hint };
}

/** A font that arrives late has other widths. */
export const forgetLines = () => laid.clear();

function paintText(c: Ctx, item: TextItem, sheet: Sheet, info: PaintInfo) {
    const { lines, hint } = linesOf(item, sheet, info.book);
    if (hint && !info.hints) return;
    if (hint) c.globalAlpha *= 0.42;
    const height = Math.max(1, lines.bottom - lines.top);
    const widest = Math.max(1, ...lines.lines.map((l) => l.width));
    c.fillStyle = paintOf(c, item.color, 0, (lines.top + lines.bottom) / 2, widest, height);
    if (item.shadow) {
        const size = lines.lines[0]?.size ?? 5;
        c.shadowColor = `rgba(0,0,0,${item.shadow * 0.8})`;
        c.shadowBlur = size * 0.32 * info.k;
        c.shadowOffsetY = size * 0.05 * info.k;
    }
    drawLines(c, item, lines);
}

function outline(c: Ctx, shape: string, w: number, h: number, radius: number) {
    const [x, y] = [-w / 2, -h / 2];
    c.beginPath();
    if (shape === "round") c.ellipse(0, 0, w / 2, h / 2, 0, 0, Math.PI * 2);
    else if (shape === "label") {
        // The corners of an old label, eaten by a circle.
        const r = Math.min(radius || Math.min(w, h) * 0.14, w / 2, h / 2);
        c.moveTo(x + r, y);
        c.lineTo(-x - r, y);
        c.arc(-x, y, r, Math.PI, Math.PI / 2, true);
        c.lineTo(-x, -y - r);
        c.arc(-x, -y, r, -Math.PI / 2, Math.PI, true);
        c.lineTo(x + r, -y);
        c.arc(x, -y, r, 0, -Math.PI / 2, true);
        c.lineTo(x, y + r);
        c.arc(x, y, r, Math.PI / 2, 0, true);
        c.closePath();
    } else if (shape === "seal") {
        const points = 30;
        for (let i = 0; i < points * 2; i++) {
            const k = i % 2 ? 0.88 : 1;
            const a = (i / points) * Math.PI;
            c.lineTo((Math.cos(a) * w * k) / 2, (Math.sin(a) * h * k) / 2);
        }
        c.closePath();
    } else c.roundRect(x, y, w, h, Math.min(radius, w / 2, h / 2));
}

function paintShape(c: Ctx, item: ShapeItem) {
    const { w, h, shape, line = 0, radius = 0 } = item;
    c.fillStyle = c.strokeStyle = paintOf(c, item.color, 0, 0, w, h);
    if (shape.startsWith("ornament:")) {
        const design = findDesign(shape.slice("ornament:".length));
        const k = Math.min(w / design.w, h / design.h);
        c.scale(k, k);
        c.translate(-design.w / 2, -design.h / 2);
        // The metal shines across the whole drawing, not its own units.
        c.fillStyle = c.strokeStyle = paintOf(c, item.color, design.w / 2, design.h / 2, design.w, design.h);
        c.lineCap = c.lineJoin = "round";
        for (const { d, s, e } of design.parts) {
            const path = new Path2D(d);
            if (s) {
                c.lineWidth = s;
                c.stroke(path);
            } else c.fill(path, e ? "evenodd" : "nonzero");
        }
        return;
    }
    if (shape === "line") {
        c.fillRect(-w / 2, -(line || 0.4) / 2, w, line || 0.4);
        return;
    }
    if (shape === "corners") {
        const long = Math.min(w, h) * 0.16;
        const inset = line / 2;
        c.lineWidth = line || 0.5;
        c.beginPath();
        for (const sx of [-1, 1])
            for (const sy of [-1, 1]) {
                const [x, y] = [sx * (w / 2 - inset), sy * (h / 2 - inset)];
                c.moveTo(x - sx * long, y);
                c.lineTo(x, y);
                c.lineTo(x, y - sy * long);
            }
        c.stroke();
        return;
    }
    if (shape === "double") {
        const thick = line || 0.8;
        c.lineWidth = thick;
        outline(c, "box", w - thick, h - thick, radius);
        c.stroke();
        const gap = thick * 2 + 0.7;
        c.lineWidth = thick * 0.35;
        outline(c, "box", w - gap * 2, h - gap * 2, Math.max(0, radius - gap));
        c.stroke();
        return;
    }
    if (shape === "frame" || line) {
        const thick = line || 0.6;
        c.lineWidth = thick;
        outline(c, shape === "frame" ? "box" : shape, w - thick, h - thick, radius);
        c.stroke();
        return;
    }
    outline(c, shape, w, h, radius);
    c.fill();
}

/** The place of each bar from the middle of its white box, in millimetres. */
export function barsOf(item: BarcodeItem): { bars: number[][]; digits: string; unit: number; top: number; foot: number } | null {
    const digits = thirteen(item.isbn);
    if (!digits) return null;
    // At both sides, the white that the readers need.
    const unit = item.w / 127;
    const [top, foot] = [-item.h / 2 + item.h * 0.19, item.h / 2 - item.h * 0.16];
    const left = -(MODULES / 2 - 2) * unit;
    const bars = ean13(digits).bars.map(({ at, width, long }) => [left + at * unit, top, width * unit, foot - top + (long ? item.h * 0.06 : 0)]);
    return { bars, digits, unit, top, foot };
}

function paintBarcode(c: Ctx, item: BarcodeItem, info: PaintInfo) {
    const { w, h } = item;
    const code = barsOf(item);
    if (!code && !info.hints) return;
    if (!code) c.globalAlpha *= 0.75;
    c.fillStyle = "#ffffff";
    c.fillRect(-w / 2, -h / 2, w, h);
    c.fillStyle = "#000000";
    c.textBaseline = "alphabetic";
    const write = (text: string, x: number, y: number, size: number, align: CanvasTextAlign) => {
        // Canvases do not like letters smaller than a pixel.
        c.save();
        c.translate(x, y);
        c.scale(size / 100, size / 100);
        c.font = "400 100px Arial, Helvetica, sans-serif";
        c.textAlign = align;
        c.fillText(text, 0, 0);
        c.restore();
    };
    if (!code) {
        write("ISBN", 0, h * 0.1, h * 0.3, "center");
        return;
    }
    if (!info.without?.has(item.id)) for (const [x, y, bw, bh] of code.bars) c.fillRect(x, y, bw, bh);
    write(`ISBN ${item.isbn.trim()}`, 0, -h / 2 + h * 0.135, h * 0.095, "center");
    const { digits, unit, foot } = code;
    const size = h * 0.125;
    const left = -(MODULES / 2 - 2) * unit;
    write(digits[0], left - 4 * unit, foot + h * 0.105, size, "right");
    for (let i = 0; i < 12; i++) write(digits[i + 1], left + (i < 6 ? 6.5 + i * 7 : 53.5 + (i - 6) * 7) * unit, foot + h * 0.105, size, "center");
}

export function paintItem(c: Ctx, item: CoverItem, cover: Cover, sheet: Sheet, info: PaintInfo) {
    const box = sheet.panels[item.panel];
    if (!box) return;
    c.save();
    if (item.panel === "spine" && item.kind !== "text") {
        // A colour for the whole spine, however wide it gets to be.
        c.beginPath();
        c.rect(box.x, 0, box.w, sheet.height);
        c.clip();
    } else if (item.kind !== "text" && !item.turn && item.w >= box.w && item.w < box.w * 1.3) {
        // One that fills its panel ends at the fold, and goes on beyond the cut.
        const from = box.x - sheet.bleed < 0.01 ? 0 : box.x;
        const to = box.x + box.w + sheet.bleed > sheet.width - 0.01 ? sheet.width : box.x + box.w;
        c.beginPath();
        c.rect(from, 0, to - from, sheet.height);
        c.clip();
    }
    c.translate(...toSheet(sheet, item.panel, [item.x, item.y]));
    c.rotate(((turnOf(sheet, item.panel) + (item.turn ?? 0)) * Math.PI) / 180);
    c.globalAlpha = item.opacity ?? 1;
    if (item.kind === "text") {
        if (!info.without?.has(item.id)) paintText(c, item, sheet, info);
    } else if (item.kind === "shape") paintShape(c, item);
    else if (item.kind === "barcode") paintBarcode(c, item, info);
    else paintPicture(c, item, { x: -item.w / 2, y: -item.h / 2, w: item.w, h: item.h }, cover.ground.colors, info);
    c.restore();
}

/** The whole sheet. Any transform of the context is kept: what it draws is
 *  the sheet, in millimetres. */
export function paintCover(c: Ctx, cover: Cover, sheet: Sheet, info: PaintInfo) {
    paintGround(c, cover, sheet, info);
    for (const item of cover.items) paintItem(c, item, cover, sheet, info);
}

/** The sheet, or a part of it, as a picture of its own. */
export function drawCover(cover: Cover, sheet: Sheet, info: PaintInfo, part: Box = { x: 0, y: 0, w: sheet.width, h: sheet.height }): HTMLCanvasElement {
    const canvas = canvasOf(part.w * info.k, part.h * info.k);
    const c = canvas.getContext("2d")!;
    c.scale(canvas.width / part.w, canvas.height / part.h);
    c.translate(-part.x, -part.y);
    paintCover(c, cover, sheet, info);
    return canvas;
}

/** The pictures that a cover uses. */
export function picturesOf(cover: Cover): string[] {
    const own = cover.items.filter((i) => i.kind === "picture").map((i) => i.asset);
    return [...new Set(cover.ground.picture ? [cover.ground.picture.asset, ...own] : own)].filter(Boolean);
}
