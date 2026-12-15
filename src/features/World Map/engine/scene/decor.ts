/// What goes around a map: the grid, the frame and the scale.

import { t } from "../../../../shared/i18n";
import { cellLength, cellPixels, roundLength } from "../../lib/distance";
import type { WorldMap } from "../../lib/model";
import { alpha, type P } from "../pen";
import type { Theme } from "../themes";
import { plainText } from "./text";

/** The part of the map that is seen, in map units. */
export interface Area {
    left: number;
    top: number;
    right: number;
    bottom: number;
}

/** Cells smaller than this on the screen are not drawn; up to twice as big,
 *  they fade. */
const SMALLEST = 5;

export function drawGrid(c: CanvasRenderingContext2D, map: WorldMap, theme: Theme, pixel: number, seen?: Area) {
    const { grid } = map.look;
    const size = cellPixels(map);
    const onScreen = size / pixel;
    if (grid === "none" || !(size > 0) || onScreen < SMALLEST) return;
    // Only what is seen: a continent of small hexes has hundreds of thousands.
    const left = Math.max(0, seen?.left ?? 0);
    const top = Math.max(0, seen?.top ?? 0);
    const right = Math.min(map.width, seen?.right ?? map.width);
    const bottom = Math.min(map.height, seen?.bottom ?? map.height);
    if (right <= left || bottom <= top) return;
    c.save();
    c.strokeStyle = alpha(theme.kind === "night" ? theme.coast : theme.ink, 0.28 * Math.min(1, (onScreen - SMALLEST) / SMALLEST));
    c.lineWidth = Math.max(pixel, Math.min(1.1, size / 12));
    c.beginPath();
    c.rect(0, 0, map.width, map.height);
    c.clip();
    c.beginPath();
    if (grid === "square") {
        for (let x = Math.max(1, Math.ceil(left / size)) * size; x <= right && x < map.width; x += size) c.moveTo(x, top), c.lineTo(x, bottom);
        for (let y = Math.max(1, Math.ceil(top / size)) * size; y <= bottom && y < map.height; y += size) c.moveTo(left, y), c.lineTo(right, y);
    } else {
        // Flat sides up; `size` is the distance between two flat sides.
        const r = size / Math.sqrt(3);
        const across = r * 1.5;
        for (let i = Math.max(0, Math.floor((left - r) / across)); i * across < right + r; i++) {
            const x = i * across;
            const start = i % 2 ? size / 2 : 0;
            for (let y = start + Math.max(0, Math.floor((top - start) / size)) * size; y < bottom + size; y += size) {
                // Three sides of each: the others are drawn by its neighbours.
                c.moveTo(x - r, y);
                c.lineTo(x - r / 2, y - size / 2);
                c.lineTo(x + r / 2, y - size / 2);
                c.lineTo(x + r, y);
            }
        }
    }
    c.stroke();
    c.restore();
}

export function drawFrame(c: CanvasRenderingContext2D, map: WorldMap, theme: Theme) {
    const { frame } = map.look;
    if (frame === "none") return;
    const { width: w, height: h } = map;
    const u = Math.min(w, h) / 100;
    const line = theme.look.line;
    const paper = theme.halo;
    c.save();
    const box = (d: number, width: number) => {
        c.lineWidth = width;
        c.strokeStyle = line;
        c.strokeRect(d, d, w - d * 2, h - d * 2);
    };
    const band = (d: number, thick: number) => {
        c.fillStyle = paper;
        c.beginPath();
        c.rect(d, d, w - d * 2, h - d * 2);
        c.rect(d + thick, d + thick, w - (d + thick) * 2, h - (d + thick) * 2);
        c.fill("evenodd");
    };
    if (frame === "line") {
        band(0, u * 2.1);
        box(u * 0.7, u * 0.42);
        box(u * 2.1, u * 0.16);
    } else if (frame === "bars") {
        const d = u * 0.8;
        const thick = u * 1.3;
        band(0, d + thick + u * 0.8);
        bars(c, w, h, d, thick, line);
        box(d, u * 0.2);
        box(d + thick, u * 0.2);
        box(d + thick + u * 0.8, u * 0.12);
    } else {
        band(0, u * 2.4);
        box(u * 0.7, u * 0.34);
        box(u * 2.4, u * 0.14);
        for (const [x, y, a] of [[0, 0, 0], [w, 0, 90], [w, h, 180], [0, h, 270]]) {
            c.save();
            c.translate(x, y);
            c.rotate((a * Math.PI) / 180);
            corner(c, u, line, paper);
            c.restore();
        }
    }
    c.restore();
}

/** Black and white pieces, as around an old chart. */
function bars(c: CanvasRenderingContext2D, w: number, h: number, d: number, thick: number, line: string) {
    c.fillStyle = line;
    const run = (from: number, to: number, paint: (a: number, b: number) => void) => {
        const n = Math.max(5, Math.round((to - from) / (thick * 7))) | 1;
        for (let i = 0; i < n; i += 2) paint(from + ((to - from) * i) / n, from + ((to - from) * (i + 1)) / n);
    };
    run(d + thick, w - d - thick, (a, b) => {
        c.fillRect(a, d, b - a, thick);
        c.fillRect(a, h - d - thick, b - a, thick);
    });
    run(d + thick, h - d - thick, (a, b) => {
        c.fillRect(d, a, thick, b - a);
        c.fillRect(w - d - thick, a, thick, b - a);
    });
    for (const x of [d, w - d - thick]) for (const y of [d, h - d - thick]) c.fillRect(x + thick * 0.28, y + thick * 0.28, thick * 0.44, thick * 0.44);
}

/** A knot of curves for the corner at the top left. */
function corner(c: CanvasRenderingContext2D, u: number, line: string, paper: string) {
    c.lineCap = "round";
    const draw = (color: string, extra: number) => {
        c.strokeStyle = color;
        for (const flip of [false, true]) {
            c.save();
            if (flip) c.transform(0, 1, 1, 0, 0, 0);
            c.lineWidth = u * 0.36 + extra;
            c.beginPath();
            c.moveTo(u * 2.4, u * 12.5);
            c.bezierCurveTo(u * 2.6, u * 8, u * 5, u * 7.4, u * 5.8, u * 9);
            c.bezierCurveTo(u * 6.4, u * 10.4, u * 4.4, u * 11, u * 4.4, u * 9.6);
            c.moveTo(u * 2.4, u * 9);
            c.bezierCurveTo(u * 2.6, u * 5.4, u * 5.2, u * 2.6, u * 7.4, u * 4.6);
            c.bezierCurveTo(u * 8.6, u * 5.9, u * 6.6, u * 7, u * 6.2, u * 5.7);
            c.stroke();
            c.restore();
        }
    };
    draw(paper, u * 0.5);
    draw(line, 0);
    c.fillStyle = line;
    c.beginPath();
    c.arc(u * 3.9, u * 3.9, u * 0.55, 0, 7);
    c.fill();
}

export function drawScaleBar(c: CanvasRenderingContext2D, map: WorldMap, theme: Theme, language: string) {
    const { scaleBar } = map.look;
    if (scaleBar === "none" || !(map.across > 0)) return;
    const unit = map.width / map.across;
    const long = roundLength(map.across * 0.2);
    const w = long * unit;
    const u = Math.min(map.width, map.height) / 100;
    const margin = u * ({ none: 4, line: 6.5, bars: 6.5, corners: 13 }[map.look.frame]);
    const x = scaleBar.endsWith("l") ? margin : map.width - margin - w;
    const y = scaleBar.startsWith("t") ? margin + u * 3 : map.height - margin;
    const h = u * 0.9;
    c.save();
    const number = (n: number) => n.toLocaleString(language, { maximumFractionDigits: 2 });
    const style = { size: u * 1.9, font: theme.font, color: theme.ink, halo: theme.halo };
    c.fillStyle = theme.halo;
    c.fillRect(x - u * 0.2, y - h - u * 0.2, w + u * 0.4, h + u * 0.4);
    c.strokeStyle = c.fillStyle = theme.look.line;
    c.lineWidth = u * 0.16;
    for (let i = 0; i < 4; i += 2) c.fillRect(x + (w * i) / 4, y - h, w / 4, h);
    c.strokeRect(x, y - h, w, h);
    plainText(c, "0", x, y - h - u * 0.9, style);
    plainText(c, number(long / 2), x + w / 2, y - h - u * 0.9, style);
    plainText(c, `${number(long)} ${map.unit}`, x + w, y - h - u * 0.9, style);
    const cell = cellLength(map);
    if (map.look.gridNote && map.look.grid !== "none" && cell > 0) {
        const length = `${number(cell)} ${map.unit}`.trim();
        const note = map.look.grid === "hex" ? t("1 hex = {length}", { length }) : t("1 square = {length}", { length });
        plainText(c, note, x, y + u * 2.3, { ...style, size: u * 1.6 }, "left");
    }
    c.restore();
}

export type { P };
