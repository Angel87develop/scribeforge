/// Boxes and curves of the map, in its own pixels (100 % zoom).

import type { RelationshipMapDto } from "../../../shared/ipc";

export interface Point {
    x: number;
    y: number;
}

export interface Box extends Point {
    w: number;
    h: number;
}

/** Size of a card. `relationship-map.css` draws it the same. */
export const CARD = { w: 108, h: 146 };

/** Space between a card and the point of an arrow. */
const GAP = 5;
const HEAD = 9;

export const middleOf = (b: Box): Point => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 });

export const grow = (b: Box, by: number): Box => ({ x: b.x - by, y: b.y - by, w: b.w + 2 * by, h: b.h + 2 * by });

export const holds = (b: Box, p: Point) => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h;

/** How much two boxes cover each other, in square pixels. */
export const overlap = (a: Box, b: Box): number =>
    Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) *
    Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));

export function around(boxes: Iterable<Box>): Box | null {
    let x0 = Infinity;
    let y0 = Infinity;
    let x1 = -Infinity;
    let y1 = -Infinity;
    for (const b of boxes) {
        x0 = Math.min(x0, b.x);
        y0 = Math.min(y0, b.y);
        x1 = Math.max(x1, b.x + b.w);
        y1 = Math.max(y1, b.y + b.h);
    }
    return x0 > x1 ? null : { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

export const boxBetween = (a: Point, b: Point): Box => ({
    x: Math.min(a.x, b.x),
    y: Math.min(a.y, b.y),
    w: Math.abs(a.x - b.x),
    h: Math.abs(a.y - b.y),
});

export interface Curve {
    /** Of the line, between the two edges. */
    path: string;
    /** Triangles at the end and at the start. */
    head: string;
    tail: string;
    /** A point of the line: 0 is the middle of the first box, 1 of the other. */
    at: (t: number) => Point;
    /** The part of the line that can be seen. */
    from: number;
    to: number;
}

const mix = (a: Point, b: Point, t: number): Point => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
const fixed = (p: Point) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`;

/** The unit vector across the line from `a` to `b`. */
export function across(a: Point, b: Point): Point {
    const d = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    return { x: -(b.y - a.y) / d, y: (b.x - a.x) / d };
}

/** A line between two boxes whose middle is `bend` pixels away from the
 *  straight one. Null when one is on top of the other. */
export function curveBetween(a: Box, b: Box, bend: number): Curve | null {
    const p0 = middleOf(a);
    const p2 = middleOf(b);
    const n = across(p0, p2);
    const p1 = { x: (p0.x + p2.x) / 2 + n.x * bend * 2, y: (p0.y + p2.y) / 2 + n.y * bend * 2 };
    const at = (t: number) => mix(mix(p0, p1, t), mix(p1, p2, t), t);

    /** Where the line leaves a box, looking from its middle (`inside`). */
    const edge = (box: Box, inside: number, outside: number) => {
        const limit = grow(box, GAP);
        // The line may come back into the box: the last way out counts.
        let near = inside;
        let far = outside;
        for (let i = 1; i <= 24; i++) {
            const t = outside + ((inside - outside) * i) / 24;
            if (holds(limit, at(t))) {
                near = t;
                break;
            }
            far = t;
        }
        for (let i = 0; i < 12; i++) {
            const t = (near + far) / 2;
            if (holds(limit, at(t))) near = t;
            else far = t;
        }
        return far;
    };
    const from = edge(a, 0, 1);
    const to = edge(b, 1, 0);
    if (from >= to) return null;

    const start = at(from);
    const end = at(to);
    const control = mix(mix(p0, p1, from), mix(p1, p2, from), to);
    const pointing = (tip: Point, back: Point) => {
        const d = Math.hypot(tip.x - back.x, tip.y - back.y) || 1;
        const u = { x: (tip.x - back.x) / d, y: (tip.y - back.y) / d };
        const base = { x: tip.x - u.x * HEAD, y: tip.y - u.y * HEAD };
        const w = HEAD * 0.46;
        return {
            base: { x: tip.x - u.x * HEAD * 0.8, y: tip.y - u.y * HEAD * 0.8 },
            path: `M${fixed(tip)}L${fixed({ x: base.x - u.y * w, y: base.y + u.x * w })}L${fixed({ x: base.x + u.y * w, y: base.y - u.x * w })}Z`,
        };
    };
    const head = pointing(end, control);
    const tail = pointing(start, control);
    return {
        path: `M${fixed(tail.base)}Q${fixed(control)} ${fixed(head.base)}`,
        head: head.path,
        tail: tail.path,
        at,
        from,
        to,
    };
}

/** How far from the straight line between two boxes a point is. */
export function bendTo(a: Box, b: Box, p: Point): number {
    const p0 = middleOf(a);
    const p2 = middleOf(b);
    const n = across(p0, p2);
    return (p.x - (p0.x + p2.x) / 2) * n.x + (p.y - (p0.y + p2.y) / 2) * n.y;
}

/** A pen stroke through some points, as fractions of a size. */
export function strokePath(points: number[], w: number, h: number): string {
    const p: Point[] = [];
    for (let i = 0; i + 1 < points.length; i += 2) p.push({ x: points[i] * w, y: points[i + 1] * h });
    if (p.length === 0) return "";
    if (p.length < 3) return `M${fixed(p[0])}L${fixed(p[p.length - 1])}`;
    let d = `M${fixed(p[0])}`;
    for (let i = 1; i < p.length - 1; i++) d += `Q${fixed(p[i])} ${fixed(mix(p[i], p[i + 1], 0.5))}`;
    return `${d}L${fixed(p[p.length - 1])}`;
}

/** The boxes of everything that shows on a map. */
export function allBoxes({ map }: RelationshipMapDto): Box[] {
    return [
        ...Object.values(map.characters)
            .filter((p) => !p.hidden)
            .map((p) => ({ x: p.x, y: p.y, ...CARD })),
        ...map.items.map((i) => ({ x: i.x, y: i.y, w: i.width, h: i.height })),
    ];
}
