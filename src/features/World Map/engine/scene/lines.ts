/// Rivers, roads, walls, borders and kingdoms.

import type { MapLine } from "../../lib/model";
import { alpha, mix, smooth, type P } from "../pen";
import type { Theme } from "../themes";

const ways = new WeakMap<readonly P[], { curve: P[]; straight: boolean }>();

/** The points of a line as it is drawn. Worked out once for each shape. */
export function wayOf(line: Pick<MapLine, "points" | "straight" | "kind">): P[] {
    const had = ways.get(line.points);
    if (had && had.straight === line.straight) return had.curve;
    const closed = line.kind === "region";
    const steps = Math.max(3, Math.min(10, Math.round(400 / Math.max(1, line.points.length))));
    const curve = line.straight ? (closed ? [...line.points, line.points[0]] : [...line.points]) : smooth(line.points, closed, steps);
    if (closed && !line.straight && curve.length) curve.push(curve[0]);
    ways.set(line.points, { curve, straight: line.straight });
    return curve;
}

const trace = (c: CanvasRenderingContext2D, way: readonly P[]) => {
    c.beginPath();
    way.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
};

export function lengthOf(way: readonly P[]): number {
    let sum = 0;
    for (let i = 1; i < way.length; i++) sum += Math.hypot(way[i][0] - way[i - 1][0], way[i][1] - way[i - 1][1]);
    return sum;
}

/** Points at the same distance from each other, with the way they look. */
export function along(way: readonly P[], gap: number, start = gap / 2): { x: number; y: number; a: number }[] {
    const out: { x: number; y: number; a: number }[] = [];
    let next = start;
    let gone = 0;
    for (let i = 1; i < way.length; i++) {
        const [ax, ay] = way[i - 1];
        const [bx, by] = way[i];
        const d = Math.hypot(bx - ax, by - ay);
        const a = Math.atan2(by - ay, bx - ax);
        while (d > 0 && next <= gone + d) {
            const k = (next - gone) / d;
            out.push({ x: ax + (bx - ax) * k, y: ay + (by - ay) * k, a });
            next += gap;
        }
        gone += d;
    }
    return out;
}

/** The outline of a river, thin where it is born and wide at its mouth. */
function bed(way: readonly P[], width: number, extra: number): P[] {
    const total = lengthOf(way) || 1;
    const left: P[] = [];
    const right: P[] = [];
    let gone = 0;
    way.forEach(([x, y], i) => {
        if (i) gone += Math.hypot(x - way[i - 1][0], y - way[i - 1][1]);
        const a = way[Math.max(0, i - 1)];
        const b = way[Math.min(way.length - 1, i + 1)];
        const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        const k = gone / total;
        const half = (width * (0.16 + 0.84 * Math.pow(k, 0.7)) * (1 + Math.sin(gone / 37) * 0.12)) / 2 + extra;
        const nx = (-(b[1] - a[1]) / len) * half;
        const ny = ((b[0] - a[0]) / len) * half;
        left.push([x + nx, y + ny]);
        right.push([x - nx, y - ny]);
    });
    return [...left, ...right.reverse()];
}

const fill = (c: CanvasRenderingContext2D, shape: readonly P[], color: string) => {
    trace(c, shape);
    c.closePath();
    c.fillStyle = color;
    c.fill();
};

const stroke = (c: CanvasRenderingContext2D, way: readonly P[], color: string, width: number, dash: number[] = [], cap: CanvasLineCap = "round") => {
    trace(c, way);
    c.strokeStyle = color;
    c.lineWidth = width;
    c.lineCap = cap;
    c.lineJoin = "round";
    c.setLineDash(dash);
    c.stroke();
    c.setLineDash([]);
};

function wall(c: CanvasRenderingContext2D, way: readonly P[], w: number, body: string, line: string) {
    stroke(c, way, line, w + 3, [], "butt");
    stroke(c, way, body, w, [], "butt");
    for (const { x, y, a } of along(way, w * 2.1)) {
        c.save();
        c.translate(x, y);
        c.rotate(a);
        c.fillStyle = body;
        c.strokeStyle = line;
        c.lineWidth = 1.6;
        c.beginPath();
        c.rect(-w * 0.55, -w * 0.95, w * 1.1, w * 1.9);
        c.fill();
        c.stroke();
        c.restore();
    }
}

/** The kingdoms go first: everything is drawn over them. */
export function drawRegion(c: CanvasRenderingContext2D, line: MapLine, theme: Theme) {
    const way = wayOf(line);
    if (way.length < 3) return;
    const color = line.color ?? "#b3473a";
    const shown = theme.kind === "ink" ? mix(color, theme.ink, 0.25) : color;
    c.save();
    fill(c, way, alpha(shown, theme.kind === "night" ? 0.14 : 0.12));
    // The colour gathers inside the border, as in an old atlas.
    trace(c, way);
    c.closePath();
    c.clip();
    for (const [w, a] of [[5.5, 0.1], [3.2, 0.14], [1.6, 0.2]]) stroke(c, way, alpha(shown, a), line.width * w);
    c.restore();
    stroke(c, way, alpha(shown, 0.95), Math.max(1.4, line.width * 0.34), [line.width * 1.5, line.width * 0.8, line.width * 0.2, line.width * 0.8]);
}

export function drawLine(c: CanvasRenderingContext2D, line: MapLine, theme: Theme) {
    const way = wayOf(line);
    if (way.length < 2) return;
    const w = line.width;
    const hatch = theme.look.hatch;
    switch (line.kind) {
        case "river": {
            const color = line.color ?? theme.river;
            const edge = line.color ? mix(line.color, "#1c2a33", 0.4) : theme.riverEdge;
            if (theme.kind === "flat" || theme.kind === "night") return fill(c, bed(way, w, 0), color);
            if (hatch && !line.color) {
                fill(c, bed(way, w, 0.7), edge);
                // Wide ones show the paper between their two banks.
                if (w > 5) fill(c, bed(way.slice(Math.floor(way.length * 0.18)), w * 0.94, -1.1), theme.sea[0]);
                return;
            }
            fill(c, bed(way, w, 1.5), alpha(edge, 0.85));
            return fill(c, bed(way, w, 0), color);
        }
        case "road": {
            const color = line.color ?? theme.road;
            if (hatch) return stroke(c, way, color, w * 0.42, [w * 1.9, w * 1.25]);
            stroke(c, way, line.color ? mix(line.color, "#2d2018", 0.45) : theme.roadEdge, w + 2.4);
            return stroke(c, way, color, w);
        }
        case "trail":
            // Over a painted ground the dots need a light edge.
            if (theme.kind === "paint") stroke(c, way, alpha(theme.road, 0.75), w * 0.95, [0.1, w * 1.5]);
            return stroke(c, way, line.color ?? theme.roadEdge, w * 0.6, [0.1, w * 1.5]);
        case "wall":
            return wall(c, way, w, line.color ?? (hatch ? theme.look.colors.wall : "#b5a993"), theme.look.line);
        case "rail": {
            const color = line.color ?? theme.look.line;
            stroke(c, way, color, w * 0.3);
            for (const { x, y, a } of along(way, w * 1.5)) {
                const dx = Math.sin(a) * w * 0.65;
                const dy = -Math.cos(a) * w * 0.65;
                stroke(c, [[x - dx, y - dy], [x + dx, y + dy]], color, w * 0.24);
            }
            return;
        }
        case "border": {
            const color = line.color ?? (theme.kind === "night" ? theme.coast : "#8f2f26");
            stroke(c, way, alpha(color, 0.18), w * 2.6);
            return stroke(c, way, color, w * 0.55, [w * 2.2, w * 1.3, 0.1, w * 1.3]);
        }
        case "sea":
            return stroke(c, way, line.color ?? (hatch ? theme.ink : theme.kind === "flat" ? "#4c86a6" : "#eaf6f8"), w * 0.5, [w * 1.4, w * 1.6]);
    }
}
