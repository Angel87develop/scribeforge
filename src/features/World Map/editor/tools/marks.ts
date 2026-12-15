/// What the tools draw over the map: rings, frames and handles that can be
/// seen over any colour.

import type { P } from "../../engine/pen";

export const MARK = "#e2482d";

/** A line that is light inside and dark outside. */
export function outline(c: CanvasRenderingContext2D, px: number, color = "#ffffff", width = 1.5) {
    c.lineWidth = px * (width + 2);
    c.strokeStyle = "rgba(20, 18, 15, 0.45)";
    c.stroke();
    c.lineWidth = px * width;
    c.strokeStyle = color;
    c.stroke();
}

export function ring(c: CanvasRenderingContext2D, [x, y]: P, radius: number, px: number, color?: string) {
    c.beginPath();
    c.arc(x, y, radius, 0, 7);
    outline(c, px, color);
}

export function path(c: CanvasRenderingContext2D, points: readonly P[], closed = false) {
    c.beginPath();
    points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    if (closed) c.closePath();
}

export function knob(c: CanvasRenderingContext2D, [x, y]: P, px: number, { round = false, size = 4.5, full = false } = {}) {
    c.beginPath();
    const r = size * px;
    if (round) c.arc(x, y, r, 0, 7);
    else c.rect(x - r, y - r, r * 2, r * 2);
    c.fillStyle = full ? MARK : "#ffffff";
    c.fill();
    c.lineWidth = px * 1.6;
    c.strokeStyle = full ? "#ffffff" : MARK;
    c.stroke();
}

/** A few words beside the pointer. */
export function tag(c: CanvasRenderingContext2D, text: string, x: number, y: number, px: number) {
    c.save();
    c.translate(x, y);
    c.scale(px, px);
    c.font = "600 12px 'Segoe UI', system-ui, sans-serif";
    const w = c.measureText(text).width + 14;
    c.beginPath();
    c.roundRect(12, 12, w, 22, 5);
    c.fillStyle = "rgba(28, 25, 21, 0.9)";
    c.fill();
    c.fillStyle = "#fff";
    c.textBaseline = "middle";
    c.fillText(text, 19, 23.5);
    c.restore();
}

export const near = ([ax, ay]: P, x: number, y: number, reach: number) => Math.hypot(ax - x, ay - y) <= reach;
