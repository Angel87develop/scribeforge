/// What the drawings of the covers are made with. Everything is in
/// millimetres, from the top left corner of the sheet, so a drawing is the
/// same on the screen and on paper.

import type { Box } from "../../lib/sheet";
import { NoiseTable, rng, type Rng } from "../../../World Map/engine/random";
import { alpha, rgb } from "../color";

export interface Scene {
    c: CanvasRenderingContext2D;
    /** The whole sheet. */
    w: number;
    h: number;
    front: Box;
    back: Box;
    spine: Box;
    /** The middle of the front: where the eye goes. */
    cx: number;
    colors: string[];
    /** The size of the shapes, around 1. */
    scale: number;
    seed: number;
    r: Rng;
    noise: NoiseTable;
    /** Pixels per millimetre. */
    k: number;
}

export interface Art {
    id: string;
    name: string;
    /** What each colour is for. */
    roles: string[];
    /** The first one is the usual. */
    palettes: string[][];
    paint: (s: Scene) => void;
}

export type P = [x: number, y: number];

export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
export const ease = (t: number) => t * t * (3 - 2 * t);

const tables = new Map<number, NoiseTable>();
/** The table takes a while to be made: the last ones are kept. */
export function noiseOf(seed: number): NoiseTable {
    let table = tables.get(seed);
    if (!table) {
        if (tables.size > 6) tables.delete(tables.keys().next().value!);
        tables.set(seed, (table = new NoiseTable(seed)));
    }
    return table;
}
export const rngOf = rng;

/** Fills the whole sheet with colours that go down. */
export function sky({ c, w, h }: Scene, stops: [at: number, color: string][]) {
    const g = c.createLinearGradient(0, 0, 0, h);
    stops.forEach(([at, color]) => g.addColorStop(clamp(at), color));
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
}

/** A light that fades all around. */
export function glow({ c }: Scene, x: number, y: number, radius: number, color: string, strong = 1) {
    const g = c.createRadialGradient(x, y, 0, x, y, radius);
    // Many stops: two alone leave a ring where it ends.
    for (let i = 0; i <= 8; i++) g.addColorStop(i / 8, alpha(color, strong * (1 - i / 8) ** 2.2));
    c.fillStyle = g;
    c.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

/** A band of mist between two heights. */
export function mist({ c, w }: Scene, y0: number, y1: number, color: string, strong: number) {
    const g = c.createLinearGradient(0, y0, 0, y1);
    for (let i = 0; i <= 6; i++) g.addColorStop(i / 6, alpha(color, strong * ease(i / 6)));
    c.fillStyle = g;
    c.fillRect(0, y0, w, y1 - y0);
}

export function disc({ c }: Scene, x: number, y: number, radius: number, paint: string | CanvasGradient) {
    c.beginPath();
    c.arc(x, y, radius, 0, Math.PI * 2);
    c.fillStyle = paint;
    c.fill();
}

/** From side to side of the sheet, each half millimetre. */
export function profile({ w }: Scene, heightAt: (x: number) => number, step = 0.5): P[] {
    const out: P[] = [];
    for (let x = -2; x <= w + 2; x += step) out.push([x, heightAt(x)]);
    return out;
}

/** Everything under a profile. */
export function ground({ c, h, w }: Scene, line: readonly P[], paint: string | CanvasGradient) {
    c.beginPath();
    line.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.lineTo(w + 4, h + 4);
    c.lineTo(-4, h + 4);
    c.closePath();
    c.fillStyle = paint;
    c.fill();
}

export function shape(c: CanvasRenderingContext2D, points: readonly P[], paint: string | CanvasGradient) {
    c.beginPath();
    points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.closePath();
    c.fillStyle = paint;
    c.fill();
}

/** A smooth line through some points. */
export function curve(c: CanvasRenderingContext2D, points: readonly P[], closed = false) {
    const n = points.length;
    const at = (i: number) => (closed ? points[(i + n) % n] : points[clamp(i, 0, n - 1)]);
    c.moveTo(...points[0]);
    for (let i = 0; i < (closed ? n : n - 1); i++) {
        const [a, b, d, e] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
        c.bezierCurveTo(b[0] + (d[0] - a[0]) / 6, b[1] + (d[1] - a[1]) / 6, d[0] - (e[0] - b[0]) / 6, d[1] - (e[1] - b[1]) / 6, d[0], d[1]);
    }
    if (closed) c.closePath();
}

/** A pine, from its foot. */
export function pine(c: CanvasRenderingContext2D, r: Rng, x: number, y: number, tall: number) {
    const wide = tall * r.in(0.15, 0.21);
    const steps = 7;
    c.beginPath();
    c.moveTo(x, y - tall);
    for (const side of [1, -1]) {
        const rows = Array.from({ length: steps }, (_, i) => i + 1);
        for (const i of side > 0 ? rows : rows.reverse()) {
            const k = i / steps;
            const out: P = [x + side * wide * k * r.in(0.8, 1.15), y - tall * (1 - k * 0.94)];
            const inner: P = [x + side * wide * k * 0.42, out[1] - tall * 0.018];
            if (side > 0) c.lineTo(...out), c.lineTo(...inner);
            else c.lineTo(...inner), c.lineTo(...out);
        }
    }
    c.closePath();
    c.fill();
}

/** Birds far away. */
export function birds(s: Scene, x: number, y: number, count: number, size: number, color: string) {
    const { c, r } = s;
    c.strokeStyle = color;
    c.lineCap = "round";
    for (let i = 0; i < count; i++) {
        const [bx, by] = [x + r.off(size * 7), y + r.off(size * 3.4)];
        const wing = size * r.in(0.6, 1.1);
        const up = wing * r.in(0.25, 0.5);
        c.lineWidth = size * 0.13;
        c.beginPath();
        c.moveTo(bx - wing, by - up * 0.4);
        c.quadraticCurveTo(bx - wing * 0.45, by - up, bx, by);
        c.quadraticCurveTo(bx + wing * 0.45, by - up, bx + wing, by - up * 0.3);
        c.stroke();
    }
}

/** Somebody seen from behind, standing; `x`, `y` is between their feet. */
export function person(c: CanvasRenderingContext2D, x: number, y: number, tall: number, coat: string, dark: string) {
    const u = tall / 100;
    const at = (px: number, py: number): P => [x + px * u, y - py * u];
    shape(c, [at(-9, 0), at(-8, 34), at(-1, 34), at(-2, 0)], dark);
    shape(c, [at(9, 0), at(8, 34), at(1, 34), at(2, 0)], dark);
    c.fillStyle = coat;
    c.beginPath();
    c.moveTo(...at(-15, 24));
    c.bezierCurveTo(...at(-13, 45), ...at(-15, 60), ...at(-12, 78));
    c.quadraticCurveTo(...at(-9, 84), ...at(0, 85));
    c.quadraticCurveTo(...at(9, 84), ...at(12, 78));
    c.bezierCurveTo(...at(15, 60), ...at(13, 45), ...at(15, 24));
    c.quadraticCurveTo(...at(0, 20), ...at(-15, 24));
    c.fill();
    c.fillStyle = dark;
    c.beginPath();
    c.ellipse(...at(0, 92), 6.2 * u, 7.6 * u, 0, 0, Math.PI * 2);
    c.fill();
}

/** A leaf from `at`, towards `angle`. */
export function leaf(c: CanvasRenderingContext2D, [x, y]: P, angle: number, long: number, wide: number, color: string, vein?: string) {
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    c.beginPath();
    c.moveTo(0, 0);
    c.bezierCurveTo(long * 0.28, -wide * 0.72, long * 0.72, -wide * 0.52, long, 0);
    c.bezierCurveTo(long * 0.72, wide * 0.52, long * 0.28, wide * 0.72, 0, 0);
    c.fillStyle = color;
    c.fill();
    if (vein) {
        c.strokeStyle = vein;
        c.lineWidth = Math.max(0.12, wide * 0.035);
        c.beginPath();
        c.moveTo(0, 0);
        c.lineTo(long * 0.9, 0);
        for (let i = 1; i < 5; i++) {
            const at = long * (0.1 + i * 0.16);
            const out = wide * 0.33 * Math.sin((Math.PI * at) / long);
            for (const side of [-1, 1]) {
                c.moveTo(at, 0);
                c.lineTo(at + long * 0.11, side * out);
            }
        }
        c.stroke();
    }
    c.restore();
}

/** Paints point by point. `colorAt` gets millimetres and writes a colour.
 *  Big sheets are done with less detail, which here is not seen. */
export function dots(s: Scene, colorAt: (x: number, y: number, out: Float32Array) => void, finest = 6) {
    const { c, w, h } = s;
    const k = Math.min(s.k, finest);
    const [pw, ph] = [Math.ceil(w * k), Math.ceil(h * k)];
    const canvas = document.createElement("canvas");
    [canvas.width, canvas.height] = [pw, ph];
    const pen = canvas.getContext("2d")!;
    const image = pen.createImageData(pw, ph);
    const out = new Float32Array([0, 0, 0, 255]);
    for (let y = 0, i = 0; y < ph; y++)
        for (let x = 0; x < pw; x++, i += 4) {
            colorAt(x / k, y / k, out);
            image.data[i] = out[0];
            image.data[i + 1] = out[1];
            image.data[i + 2] = out[2];
            image.data[i + 3] = out[3];
        }
    pen.putImageData(image, 0, 0);
    c.imageSmoothingQuality = "high";
    c.drawImage(canvas, 0, 0, pw / k, ph / k);
    canvas.width = 0;
}

/** Writes the mix of some colours, at any point from 0 to 1. */
export function ramp(colors: readonly string[]): (t: number, out: Float32Array) => void {
    const list = colors.map(rgb);
    const last = list.length - 1;
    return (t, out) => {
        const v = clamp(t) * last;
        const i = Math.min(last - 1, v | 0);
        const f = v - i;
        for (let n = 0; n < 3; n++) out[n] = list[i][n] + (list[i + 1][n] - list[i][n]) * f;
    };
}
