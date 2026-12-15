/// The names on the map: straight, bent, or following a river.

import type { MapLabel } from "../../lib/model";
import type { P } from "../pen";
import type { Theme } from "../themes";
import { lengthOf } from "./lines";

export interface Lettering {
    size: number;
    font: string;
    color: string;
    halo: string | null;
    bold?: boolean;
    italic?: boolean;
    /** In map units. */
    spacing?: number;
}

const fontOf = (s: Lettering) => `${s.italic ? "italic " : ""}${s.bold ? "700" : "500"} ${s.size}px ${s.font}`;

function prepare(c: CanvasRenderingContext2D, style: Lettering) {
    c.font = fontOf(style);
    c.textBaseline = "alphabetic";
    c.textAlign = "left";
    c.lineJoin = "round";
    c.fillStyle = style.color;
    if (style.halo) {
        c.strokeStyle = style.halo;
        c.lineWidth = style.size * 0.2;
    }
}

/** Where each letter goes and how wide the whole is. */
function measure(c: CanvasRenderingContext2D, text: string, spacing: number) {
    const letters = [...text];
    // Measured by its beginning and not letter by letter, so the pairs that
    // go close together stay so.
    const at = letters.map((_, i) => c.measureText(letters.slice(0, i).join("")).width + i * spacing);
    const width = c.measureText(text).width + Math.max(0, letters.length - 1) * spacing;
    return { letters, at, width };
}

export function widthOf(c: CanvasRenderingContext2D, text: string, style: Lettering): number {
    c.save();
    c.font = fontOf(style);
    const w = c.measureText(text).width + Math.max(0, [...text].length - 1) * (style.spacing ?? 0);
    c.restore();
    return w;
}

/** One line with its middle at a point. */
export function plainText(c: CanvasRenderingContext2D, text: string, x: number, y: number, style: Lettering, align: "center" | "left" = "center") {
    c.save();
    prepare(c, style);
    c.letterSpacing = `${style.spacing ?? 0}px`;
    const w = c.measureText(text).width - (style.spacing ?? 0);
    const left = align === "center" ? x - w / 2 : x;
    if (style.halo) {
        c.globalAlpha *= 0.86;
        c.strokeText(text, left, y);
        c.globalAlpha /= 0.86;
    }
    c.fillText(text, left, y);
    c.restore();
}

/** Letters on an arc; `bend` 1 is close to half a circle. */
function bentText(c: CanvasRenderingContext2D, text: string, style: Lettering, bend: number) {
    c.save();
    prepare(c, style);
    const { letters, at, width } = measure(c, text, style.spacing ?? 0);
    const turn = bend * Math.PI * 0.9;
    const radius = width / turn;
    const draw = (halo: boolean) =>
        letters.forEach((letter, i) => {
            const w = c.measureText(letter).width;
            const a = ((at[i] + w / 2) / width - 0.5) * turn;
            c.save();
            c.translate(Math.sin(a) * radius, radius - Math.cos(a) * radius);
            c.rotate(a);
            if (halo) c.strokeText(letter, -w / 2, 0);
            else c.fillText(letter, -w / 2, 0);
            c.restore();
        });
    if (style.halo) {
        c.globalAlpha *= 0.86;
        draw(true);
        c.globalAlpha /= 0.86;
    }
    draw(false);
    c.restore();
}

/** The name of a river or a road, written on its own way. */
export function textAlong(c: CanvasRenderingContext2D, text: string, way: readonly P[], style: Lettering, lift: number) {
    c.save();
    prepare(c, style);
    const { letters, at, width } = measure(c, text, style.spacing ?? 0);
    const total = lengthOf(way);
    if (total < width * 1.15) return c.restore();
    // From left to right, whatever way the line was drawn.
    const road = way[0][0] <= way[way.length - 1][0] ? way : [...way].reverse();
    const start = (total - width) / 2;
    const spots = letters.map((letter, i) => {
        const w = c.measureText(letter).width;
        return { letter, w, ...spot(road, start + at[i] + w / 2, style.size * 1.6) };
    });
    for (const halo of [true, false]) {
        if (halo && !style.halo) continue;
        for (const { letter, w, x, y, a } of spots) {
            c.save();
            c.translate(x, y);
            c.rotate(a);
            if (halo) c.strokeText(letter, -w / 2, -lift);
            else c.fillText(letter, -w / 2, -lift);
            c.restore();
        }
    }
    c.restore();
}

/** A point at some distance from the start, turned as the way goes around it. */
function spot(way: readonly P[], d: number, around: number) {
    const point = (distance: number): P => {
        let left = Math.max(0, distance);
        for (let i = 1; i < way.length; i++) {
            const [ax, ay] = way[i - 1];
            const [bx, by] = way[i];
            const len = Math.hypot(bx - ax, by - ay);
            if (left <= len && len > 0) return [ax + ((bx - ax) * left) / len, ay + ((by - ay) * left) / len];
            left -= len;
        }
        return way[way.length - 1];
    };
    const [x, y] = point(d);
    const [ax, ay] = point(d - around);
    const [bx, by] = point(d + around);
    return { x, y, a: Math.atan2(by - ay, bx - ax) };
}

export const letteringOf = (label: MapLabel, theme: Theme): Lettering => ({
    size: label.size,
    font: label.font ? `'${label.font}', ${theme.font}` : theme.font,
    color: label.color ?? theme.ink,
    halo: theme.halo,
    bold: label.bold,
    italic: label.italic,
    spacing: (label.spacing / 100) * label.size,
});

const textOf = (label: MapLabel) => (label.caps ? label.text.toLocaleUpperCase() : label.text);

export function drawLabel(c: CanvasRenderingContext2D, label: MapLabel, theme: Theme) {
    const style = letteringOf(label, theme);
    const lines = textOf(label).split("\n");
    c.save();
    c.translate(label.x, label.y);
    c.rotate((label.turn * Math.PI) / 180);
    lines.forEach((text, i) => {
        c.save();
        c.translate(0, (i - (lines.length - 1) / 2) * label.size * 1.15 + label.size * 0.34);
        if (Math.abs(label.bend) < 0.02 || [...text].length < 2) plainText(c, text, 0, 0, style);
        else bentText(c, text, style, label.bend);
        c.restore();
    });
    c.restore();
}

/** Width and height that a label takes before turning it. */
export function labelBox(c: CanvasRenderingContext2D, label: MapLabel, theme: Theme): { w: number; h: number; dy: number } {
    const style = letteringOf(label, theme);
    const lines = textOf(label).split("\n");
    const w = Math.max(...lines.map((line) => widthOf(c, line, style)), label.size * 0.6);
    const turn = Math.abs(label.bend) * Math.PI * 0.9;
    if (turn < 0.07) return { w, h: lines.length * label.size * 1.15, dy: 0 };
    const radius = w / turn;
    const drop = radius * (1 - Math.cos(Math.min(Math.PI, turn) / 2));
    return { w: 2 * radius * Math.sin(Math.min(Math.PI, turn) / 2) + label.size, h: drop + lines.length * label.size * 1.15, dy: (Math.sign(label.bend) * drop) / 2 };
}
