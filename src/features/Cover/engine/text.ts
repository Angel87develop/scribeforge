/// The letters of the cover: their lines, their size and where each one goes.
/// Everything is measured once, at a big size, so it is the same at any zoom.

import type { CoverText } from "../lib/model";
import { PT } from "../lib/model";

/** Size at which the letters are measured, in pixels. */
const REF = 100;
const SMALLEST = 4;

const measurer = document.createElement("canvas").getContext("2d")!;
measurer.textRendering = "geometricPrecision";
const widths = new Map<string, number>();

export const fontCss = (t: Pick<CoverText, "font" | "bold" | "italic">, size: number) => `${t.italic ? "italic " : ""}${t.bold ? "700" : "400"} ${size}px "${t.font}", Georgia, serif`;

/** Width of a text, in sizes. */
function widthOf(font: string, text: string): number {
    const key = `${font}|${text}`;
    let w = widths.get(key);
    if (w === undefined) {
        if (widths.size > 6000) widths.clear();
        measurer.font = font;
        widths.set(key, (w = measurer.measureText(text).width / REF));
    }
    return w;
}

/** A font that arrives late has other widths. */
export const forgetWidths = () => widths.clear();

export interface Line {
    text: string;
    /** Where its first letter rests, from the middle of the box; in mm. */
    x: number;
    y: number;
    /** Size of the letters, in mm. */
    size: number;
    width: number;
    /** Room added after each letter and at each space, in mm. */
    gap: number;
    spread: number;
}

export interface Laid {
    lines: Line[];
    /** The size it has in the end, in points. */
    size: number;
    /** There is text that does not fit. */
    over: boolean;
    top: number;
    bottom: number;
}

/** The lines of a text in a box, `w` by `h` millimetres. */
export function layOut(t: CoverText, words: string, w: number, h: number): Laid {
    const text = (t.caps ? words.toLocaleUpperCase(document.documentElement.lang || undefined) : words).replace(/\r/g, "");
    const font = fontCss(t, REF);
    if (!text.trim()) return { lines: [], size: t.size, over: false, top: 0, bottom: 0 };
    measurer.font = font;
    const capital = measurer.measureText("H").actualBoundingBoxAscent / REF || 0.7;
    return t.fit === "fill" ? fill(t, text, font, w, h) : flow(t, text, font, capital, w, h);
}

/** Width of a line, in sizes, with the room between its letters. */
const lineWidth = (font: string, text: string, gap: number) => widthOf(font, text) + Math.max(0, [...text].length - 1) * gap;

function wrap(font: string, text: string, gap: number, room: number): { lines: { text: string; last: boolean }[]; wide: boolean } {
    const lines: { text: string; last: boolean }[] = [];
    let wide = false;
    for (const paragraph of text.split("\n")) {
        let line = "";
        for (const word of paragraph.split(/ +/)) {
            const next = line ? `${line} ${word}` : word;
            if (line && lineWidth(font, next, gap) > room) {
                lines.push({ text: line, last: false });
                line = word;
            } else line = next;
            if (lineWidth(font, word, gap) > room + 0.001) wide = true;
        }
        lines.push({ text: line, last: true });
    }
    return { lines, wide };
}

function flow(t: CoverText, text: string, font: string, capital: number, w: number, h: number): Laid {
    const gap = t.spacing / 100;
    const low = 0.22;
    let size = t.size;
    let lines: { text: string; last: boolean }[];
    let over: boolean;
    for (;;) {
        const mm = size * PT;
        const cut = wrap(font, text, gap, w / mm);
        lines = cut.lines;
        const height = (capital + (lines.length - 1) * t.leading + low) * mm;
        over = cut.wide || height > h + 0.05;
        if (!over || t.fit === "fixed" || size <= SMALLEST) break;
        size = Math.max(SMALLEST, size * 0.965);
    }
    const mm = size * PT;
    const step = t.leading * mm;
    const inked = (lines.length - 1) * step + capital * mm;
    const first = { top: -h / 2 + capital * mm, middle: -inked / 2 + capital * mm, bottom: h / 2 - low * mm - (lines.length - 1) * step }[t.valign];
    const out = lines.map(({ text: line, last }, i): Line => {
        const width = lineWidth(font, line, gap) * mm;
        const spaces = line.split(" ").length - 1;
        const spread = t.align === "justify" && !last && spaces > 0 ? (w - width) / spaces : 0;
        const x = t.align === "center" ? -width / 2 : t.align === "right" ? w / 2 - width : -w / 2;
        return { text: line, x, y: first + i * step, size: mm, width: width + spread * spaces, gap: gap * mm, spread };
    });
    return { lines: out, size: Math.round(size * 10) / 10, over, top: first - capital * mm, bottom: first + (lines.length - 1) * step + low * mm };
}

/** Big letters: every line takes the whole width, and its size is the one it
 *  needs for it. */
function fill(t: CoverText, text: string, font: string, w: number, h: number): Laid {
    const gap = t.spacing / 100;
    const own = text.split("\n").filter((l) => l.trim());
    const options = own.length > 1 ? [own] : splits(font, own[0].trim().split(/ +/), gap);
    let best: { rows: ReturnType<typeof rows>; k: number; score: number } | null = null;
    for (const lines of options) {
        const made = rows(t, font, lines, gap, w);
        const k = Math.min(1, h / made.height);
        // The one that covers more of the box, with few and similar lines.
        const score = made.height * k * k - lines.length * h * 0.012;
        if (!best || score > best.score) best = { rows: made, k, score };
    }
    const { rows: made, k } = best!;
    const height = made.height * k;
    let y = { top: -h / 2, middle: -height / 2, bottom: h / 2 - height }[t.valign];
    const top = y;
    const lines = made.list.map(({ text: line, size, up, down }, i): Line => {
        if (i) y += made.between * k;
        y += up * k;
        const width = w * k;
        const x = t.align === "left" ? -w / 2 : t.align === "right" ? w / 2 - width : -width / 2;
        const out = { text: line, x, y, size: size * k, width, gap: gap * size * k, spread: 0 };
        y += down * k;
        return out;
    });
    return { lines, size: Math.round((Math.max(...lines.map((l) => l.size)) / PT) * 10) / 10, over: false, top, bottom: y };
}

function rows(t: CoverText, font: string, lines: string[], gap: number, w: number) {
    measurer.font = font;
    const between = w * 0.035 * t.leading;
    const list = lines.map((text) => {
        const size = Math.min(w / lineWidth(font, text, gap), t.size * PT * 4);
        const ink = measurer.measureText(text);
        return { text, size, up: (ink.actualBoundingBoxAscent / REF) * size, down: Math.max(0, (ink.actualBoundingBoxDescent / REF) * size) };
    });
    return { list, between, height: list.reduce((sum, l) => sum + l.up + l.down, 0) + between * (list.length - 1) };
}

/** The ways of cutting a title in lines of similar width. */
function splits(font: string, words: string[], gap: number): string[][] {
    const out: string[][] = [];
    const widthFrom = (a: number, b: number) => lineWidth(font, words.slice(a, b).join(" "), gap);
    for (let n = 1; n <= Math.min(words.length, 7); n++) {
        // The cut whose widest line is the narrowest.
        const best: { cost: number; from: number }[][] = [Array.from({ length: words.length + 1 }, (_, i) => ({ cost: i ? Infinity : 0, from: 0 }))];
        for (let line = 1; line <= n; line++) {
            best.push(
                Array.from({ length: words.length + 1 }, (_, end) => {
                    let found = { cost: Infinity, from: 0 };
                    for (let from = line - 1; from < end; from++) {
                        const cost = Math.max(best[line - 1][from].cost, widthFrom(from, end));
                        if (cost < found.cost) found = { cost, from };
                    }
                    return found;
                }),
            );
        }
        const lines: string[] = [];
        let end = words.length;
        for (let line = n; line > 0; line--) {
            const { from } = best[line][end];
            lines.unshift(words.slice(from, end).join(" "));
            end = from;
        }
        out.push(lines);
    }
    return out;
}

/** Draws the lines with the middle of their box at the origin. */
export function drawLines(c: CanvasRenderingContext2D, t: CoverText, laid: Laid) {
    c.textBaseline = "alphabetic";
    c.textAlign = "left";
    c.textRendering = "geometricPrecision";
    for (const line of laid.lines) {
        if (!line.text) continue;
        c.font = fontCss(t, REF);
        c.letterSpacing = `${(line.gap / line.size) * REF}px`;
        c.wordSpacing = `${(line.spread / line.size) * REF}px`;
        c.save();
        c.translate(line.x, line.y);
        c.scale(line.size / REF, line.size / REF);
        c.fillText(line.text, 0, 0);
        c.restore();
    }
    c.letterSpacing = "0px";
    c.wordSpacing = "0px";
}

/** Where each letter of a line begins, in points from the first one. */
export function letterPlaces(t: CoverText, line: Line): number[] {
    const font = fontCss(t, REF);
    const letters = [...line.text];
    let spaces = 0;
    return letters.map((letter, i) => {
        // Measured by its beginning, so the pairs that go close stay so.
        const at = widthOf(font, letters.slice(0, i + 1).join("")) - widthOf(font, letter);
        const x = at * line.size + i * line.gap + spaces * line.spread;
        if (letter === " ") spaces++;
        return Math.round((x / PT) * 100) / 100;
    });
}
