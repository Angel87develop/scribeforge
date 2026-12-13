/// Placing the cards by themselves: the ones with a relationship near each
/// other, the rest in rows below.

import { around, CARD, grow, holds, middleOf, overlap, type Box, type Point } from "./geometry";

type Pair = [a: number, b: number];

/** Distance that two related cards tend to. */
const REACH = 250;
/** Free space between two cards, with room for the names of the lines. */
const APART = { x: 74, y: 62 };
/** Free space between two cards in a row. */
const ROOM = 26;
const STEPS = 260;
/** Different starts to choose the tidiest result from. */
const TRIES = 14;

/** A place for each card. The same input gives the same result. */
export function arrange(ids: string[], pairs: [string, string][]): Map<string, Point> {
    const degree = new Map<string, number>(ids.map((id) => [id, 0]));
    const joined = new Map<string, [string, string]>();
    for (const [a, b] of pairs) if (a !== b && degree.has(a) && degree.has(b)) joined.set([a, b].sort().join(), [a, b]);
    for (const pair of joined.values()) for (const id of pair) degree.set(id, degree.get(id)! + 1);
    const related = ids.filter((id) => degree.get(id)! > 0).sort((a, b) => degree.get(b)! - degree.get(a)!);
    const alone = ids.filter((id) => degree.get(id) === 0);

    const index = new Map(related.map((id, i) => [id, i]));
    const links = [...joined.values()].map(([a, b]): Pair => [index.get(a)!, index.get(b)!]);
    let boxes: Box[] = [];
    let best = Infinity;
    // With many cards each try takes longer and differs less.
    for (let turn = 0; turn < (related.length > 60 ? 3 : TRIES) && related.length > 0; turn++) {
        const made = spread(related.length, links, turn);
        const score = untidiness(made, links);
        if (score >= best) continue;
        best = score;
        boxes = made;
    }

    const out = new Map(related.map((id, i) => [id, { x: boxes[i].x, y: boxes[i].y }]));
    const block = around(boxes) ?? { x: 0, y: -CARD.h - ROOM * 2, w: 0, h: CARD.h };
    const columns = Math.max(Math.ceil(Math.sqrt(alone.length * 2.2)), Math.floor((block.w + ROOM) / (CARD.w + ROOM)));
    const inRow = Math.min(columns, alone.length);
    const left = block.x + (block.w - inRow * (CARD.w + ROOM) + ROOM) / 2;
    alone.forEach((id, i) => {
        out.set(id, {
            x: left + (i % columns) * (CARD.w + ROOM),
            y: block.y + block.h + ROOM * 2 + Math.floor(i / columns) * (CARD.h + ROOM),
        });
    });
    for (const [id, at] of out) out.set(id, { x: Math.round(at.x), y: Math.round(at.y) });
    return out;
}

/** Cards that push the others away and are pulled by the ones they know. They
 *  start in a spiral with the best connected in the middle; each `turn`
 *  gives them another order. */
function spread(count: number, links: Pair[], turn: number): Box[] {
    const p = Array.from({ length: count }, (_, i) => {
        const r = REACH * 0.62 * Math.sqrt(i);
        const angle = i * (2.39996 + turn * 0.71);
        return { x: r * Math.cos(angle), y: r * Math.sin(angle) };
    });
    const known = new Set(links.flatMap(([a, b]) => [a * count + b, b * count + a]));
    for (let step = 0; step < STEPS; step++) {
        const force = p.map((a) => ({ x: -a.x * 0.35, y: -a.y * 0.5 }));
        for (let i = 0; i < count; i++) {
            for (let j = i + 1; j < count; j++) {
                const dx = p[i].x - p[j].x || 0.01 * (i + 1);
                const dy = p[i].y - p[j].y || 0.01 * (j + 1);
                const d = Math.hypot(dx, dy);
                let f = (REACH * REACH) / d / d;
                if (known.has(i * count + j)) f -= d / REACH;
                force[i].x += dx * f;
                force[i].y += dy * f;
                force[j].x -= dx * f;
                force[j].y -= dy * f;
            }
        }
        const most = 60 * (1 - step / STEPS) + 1;
        p.forEach((a, i) => {
            const f = Math.hypot(force[i].x, force[i].y) || 1;
            const move = Math.min(f, most) / f;
            a.x += force[i].x * move;
            a.y += force[i].y * move;
        });
    }
    // Screens are wider than tall.
    const boxes = p.map((a) => ({ x: a.x * 1.2, y: a.y * 0.9, w: CARD.w, h: CARD.h }));
    separate(boxes);
    return boxes;
}

/** Lines that go under a card or cross another line, how long they are, and
 *  how small everything has to be to fit on a screen. */
function untidiness(boxes: Box[], links: Pair[]): number {
    const middles = boxes.map(middleOf);
    const side = (a: Point, b: Point, c: Point) => Math.sign((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x));
    const { w, h } = around(boxes)!;
    let total = (Math.max(w / 1.5, h) / REACH) * 1.5;
    links.forEach(([a, b], n) => {
        const p = middles[a];
        const q = middles[b];
        const length = Math.hypot(p.x - q.x, p.y - q.y);
        total += length / REACH / 2;
        const steps = Math.ceil(length / 24);
        boxes.forEach((box, i) => {
            if (i === a || i === b) return;
            for (let s = 1; s < steps; s++) {
                if (!holds(box, { x: p.x + ((q.x - p.x) * s) / steps, y: p.y + ((q.y - p.y) * s) / steps })) continue;
                total += 5;
                return;
            }
        });
        for (const [c, d] of links.slice(n + 1)) {
            if (a === c || a === d || b === c || b === d) continue;
            const r = middles[c];
            const s = middles[d];
            if (side(p, q, r) !== side(p, q, s) && side(r, s, p) !== side(r, s, q)) total += 1;
        }
    });
    return total;
}

/** Move boxes apart until each one has its space. */
function separate(boxes: Box[]) {
    for (let pass = 0; pass < 200; pass++) {
        let moved = false;
        for (let i = 0; i < boxes.length; i++) {
            for (let j = i + 1; j < boxes.length; j++) {
                const a = boxes[i];
                const b = boxes[j];
                const dx = a.x - b.x;
                const dy = a.y - b.y;
                const x = CARD.w + APART.x - Math.abs(dx);
                const y = CARD.h + APART.y - Math.abs(dy);
                if (x <= 0.5 || y <= 0.5) continue;
                moved = true;
                if (x < y) {
                    const by = (x / 2) * (dx < 0 ? -1 : 1);
                    a.x += by;
                    b.x -= by;
                } else {
                    const by = (y / 2) * (dy < 0 ? -1 : 1);
                    a.y += by;
                    b.y -= by;
                }
            }
        }
        if (!moved) return;
    }
}

/** The free place for a box nearest to a point (its middle). */
export function freePlace(taken: Iterable<Box>, near: Point, w = CARD.w, h = CARD.h): Point {
    const boxes = [...taken];
    const free = (p: Point) => {
        const box = grow({ ...p, w, h }, ROOM / 2);
        return boxes.every((b) => overlap(box, b) === 0);
    };
    for (let i = 0; i < 4000; i++) {
        const r = 22 * Math.sqrt(i);
        const p = {
            x: Math.round(near.x - w / 2 + r * Math.cos(i * 2.39996) * 1.3),
            y: Math.round(near.y - h / 2 + r * Math.sin(i * 2.39996)),
        };
        if (free(p)) return p;
    }
    return { x: near.x - w / 2, y: near.y - h / 2 };
}
