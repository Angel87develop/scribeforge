/// The drawing of the tree: where each card goes and the path of each line.

import type { Family, Kinfolk, Loose } from "./family";
import { inRows, type Block } from "./generations";
import { arrange, CARD, COUPLE_GAP, type Edge, type Node } from "./order";
import type { Bond, Nature } from "./words";

export { CARD };

export interface Box {
    x: number;
    y: number;
    w: number;
    h: number;
}
type P = { x: number; y: number };

export interface Couple {
    id: string;
    a: string;
    b: string;
    bond: Bond | null;
    path: string;
    /** Where its sign goes. */
    at: P;
}
export interface Descent {
    id: string;
    nature: Nature;
    people: string[];
    path: string;
}
export interface LooseLine {
    id: string;
    people: [string, string];
    label: string;
    path: string;
    at: P;
}

export interface Drawing {
    cards: ReadonlyMap<string, Box>;
    couples: Couple[];
    descents: Descent[];
    loose: LooseLine[];
    box: Box;
}

/** Room between two rows, and what each line lying down adds to it. */
const ROOM = 66;
const TRACK = 13;
const FIRST_TRACK = 34;
/** From the top of a card, where the lines of the couples are. */
const HEART = 56;
const BLOCK_GAP = 90;
const ROUND = 9;

/** A line with round corners. */
function rounded(points: P[]): string {
    const way = points.filter((p, i) => !i || Math.abs(p.x - points[i - 1].x) > 0.5 || Math.abs(p.y - points[i - 1].y) > 0.5);
    let out = `M${way[0].x.toFixed(1)} ${way[0].y.toFixed(1)}`;
    for (let i = 1; i < way.length; i++) {
        const [a, b, c] = [way[i - 1], way[i], way[i + 1]];
        if (!c) {
            out += `L${b.x.toFixed(1)} ${b.y.toFixed(1)}`;
            break;
        }
        const before = Math.hypot(b.x - a.x, b.y - a.y);
        const after = Math.hypot(c.x - b.x, c.y - b.y);
        const r = Math.min(ROUND, before / 2, after / 2);
        const p = { x: b.x - ((b.x - a.x) / before) * r, y: b.y - ((b.y - a.y) / before) * r };
        const q = { x: b.x + ((c.x - b.x) / after) * r, y: b.y + ((c.y - b.y) / after) * r };
        out += `L${p.x.toFixed(1)} ${p.y.toFixed(1)}Q${b.x.toFixed(1)} ${b.y.toFixed(1)} ${q.x.toFixed(1)} ${q.y.toFixed(1)}`;
    }
    return out;
}

/** A hop from one row to the next: what a family has there. */
interface Hop {
    family: Family;
    from: Node;
    edges: Edge[];
    x: number;
    left: number;
    right: number;
    track: number;
}

function drawBlock(block: Block, folk: Kinfolk): Omit<Drawing, "loose"> {
    const { rows, edges, nodeOf } = arrange(block, folk);
    const cards = new Map<string, Box>();

    // ---- Lines lying down, each in its own track ----

    const hops: Hop[] = [];
    for (const row of rows)
        for (const from of row)
            for (const family of new Set(from.down.map((e) => e.family))) {
                const mine = edges.filter((e) => e.from === from && e.family === family);
                const x = from.x + mine[0].out;
                const ends = mine.map((e) => e.to.x + e.into);
                hops.push({ family, from, edges: mine, x, left: Math.min(x, ...ends), right: Math.max(x, ...ends), track: 0 });
            }
    const tops: number[] = [];
    const tracks: number[] = [];
    let y = 0;
    rows.forEach((row, i) => {
        tops.push(y);
        const here = hops.filter((h) => h.from.row === i && h.right - h.left > 1).sort((a, b) => a.right - a.left - (b.right - b.left));
        const used: Hop[][] = [];
        for (const hop of here) {
            let t = used.findIndex((list) => list.every((o) => hop.right + 12 < o.left || hop.left - 12 > o.right));
            if (t < 0) t = used.push([]) - 1;
            used[t].push(hop);
            hop.track = t;
        }
        tracks.push(used.length);
        const full = row.some((n) => n.members.length);
        y += (full ? CARD.h : 0) + (full ? ROOM : FIRST_TRACK) + Math.max(0, used.length - 1) * TRACK;
        for (const node of row) node.members.forEach((id, k) => cards.set(id, { x: node.x + k * (CARD.w + COUPLE_GAP), y: tops[i], w: CARD.w, h: CARD.h }));
    });
    const bottomOf = (i: number) => tops[i] + (rows[i].some((n) => n.members.length) ? CARD.h : 0);

    // ---- Couples ----

    const couples: Couple[] = [];
    const leaving = new Map<string, P>();
    for (const u of folk.unions) {
        const [a, b] = [cards.get(u.a), cards.get(u.b)];
        if (!a || !b) continue;
        const node = nodeOf.get(u.a)!;
        const [l, r] = a.x < b.x ? [a, b] : [b, a];
        if (node === nodeOf.get(u.b)) {
            const steps = Math.abs(node.members.indexOf(u.a) - node.members.indexOf(u.b));
            if (steps === 1) {
                const at = { x: (l.x + l.w + r.x) / 2, y: l.y + HEART };
                leaving.set(u.id, at);
                couples.push({ id: u.id, a: u.a, b: u.b, bond: u.bond, path: `M${l.x + l.w} ${at.y}H${r.x}`, at });
            } else {
                // Under those who are in between.
                const low = l.y + l.h + 8 + steps * 4;
                const at = { x: r.x - COUPLE_GAP / 2, y: low };
                leaving.set(u.id, at);
                couples.push({ id: u.id, a: u.a, b: u.b, bond: u.bond, path: rounded([{ x: l.x + l.w / 2 + steps * 9, y: l.y + l.h }, { x: l.x + l.w / 2 + steps * 9, y: low }, { x: r.x + r.w / 2 - 14, y: low }, { x: r.x + r.w / 2 - 14, y: r.y + r.h }]), at: { x: (l.x + r.x + r.w) / 2, y: low } });
            }
            continue;
        }
        const { path, at } = curve(a, b);
        couples.push({ id: u.id, a: u.a, b: u.b, bond: u.bond, path, at });
    }

    // ---- From parents to children ----

    const descents = new Map<string, { family: Family; parts: string[] }>();
    for (const hop of hops) {
        const i = hop.from.row;
        const pass = !hop.from.members.length;
        const two = hop.edges[0].parents.length === 2;
        const start = two ? (leaving.get(hop.edges[0].parents.slice().sort().join("|"))?.y ?? tops[i] + HEART) : pass ? tops[i] : bottomOf(i);
        const bus = bottomOf(i) + (rows[i].some((n) => n.members.length) ? FIRST_TRACK : FIRST_TRACK / 2) + hop.track * TRACK;
        const parts = hop.edges.map((e) => {
            const x = e.to.x + e.into;
            const end = tops[i + 1];
            // Without parents the line begins where the siblings are joined.
            const from = hop.family.parents.length ? start : bus;
            const near = Math.abs(x - hop.x);
            // Almost under the parents: straight, or a bend without corners.
            if (near < 4) return `M${hop.x.toFixed(1)} ${from.toFixed(1)}L${x.toFixed(1)} ${end.toFixed(1)}`;
            if ( near < ROUND * 2 && end - bus > 20) return `M${hop.x.toFixed(1)} ${from.toFixed(1)}V${bus.toFixed(1)}C${hop.x.toFixed(1)} ${(bus + 14).toFixed(1)} ${x.toFixed(1)} ${(bus + 6).toFixed(1)} ${x.toFixed(1)} ${(bus + 20).toFixed(1)}V${end.toFixed(1)}`;
            return rounded([
                { x: hop.x, y: from },
                { x: hop.x, y: bus },
                { x, y: bus },
                { x, y: end },
            ]);
        });
        // A line that only goes through this row.
        if (pass && hop.family.parents.length) parts.push(`M${hop.x.toFixed(1)} ${tops[i]}V${bottomOf(i)}`);
        const all = descents.get(hop.family.id) ?? { family: hop.family, parts: [] };
        all.parts.push(...parts);
        descents.set(hop.family.id, all);
    }

    const boxes = [...cards.values()];
    const x0 = Math.min(...boxes.map((b) => b.x));
    const y0 = Math.min(...boxes.map((b) => b.y), tops[0]);
    return {
        cards,
        couples,
        descents: [...descents.values()].map(({ family, parts }) => ({ id: family.id, nature: family.nature, people: [...family.parents, ...family.children], path: parts.join("") })),
        box: { x: x0, y: y0, w: Math.max(...boxes.map((b) => b.x + b.w)) - x0, h: Math.max(...boxes.map((b) => b.y + b.h)) - y0 },
    };
}

/** A soft line between two cards, from the sides that are nearest. */
function curve(a: Box, b: Box): { path: string; at: P } {
    const [ca, cb] = [a, b].map((c) => ({ x: c.x + c.w / 2, y: c.y + c.h / 2 }));
    let p: P, q: P, p1: P, q1: P;
    if (Math.abs(ca.y - cb.y) < a.h / 2) {
        // In the same row: an arch over those in between.
        const up = 34 + Math.min(40, Math.abs(ca.x - cb.x) / 16);
        [p, q] = [
            { x: ca.x, y: a.y },
            { x: cb.x, y: b.y },
        ];
        [p1, q1] = [
            { x: ca.x, y: a.y - up },
            { x: cb.x, y: b.y - up },
        ];
    } else {
        const [s, t] = ca.y < cb.y ? [a.y + a.h, b.y] : [a.y, b.y + b.h];
        const bend = Math.max(30, Math.abs(t - s) / 2) * Math.sign(t - s);
        [p, q] = [
            { x: ca.x, y: s },
            { x: cb.x, y: t },
        ];
        [p1, q1] = [
            { x: ca.x, y: s + bend },
            { x: cb.x, y: t - bend },
        ];
    }
    const n = (v: number) => v.toFixed(1);
    return {
        path: `M${n(p.x)} ${n(p.y)}C${n(p1.x)} ${n(p1.y)} ${n(q1.x)} ${n(q1.y)} ${n(q.x)} ${n(q.y)}`,
        at: { x: (p.x + 3 * p1.x + 3 * q1.x + q.x) / 8, y: (p.y + 3 * p1.y + 3 * q1.y + q.y) / 8 },
    };
}

const PAIR = /(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)/g;
/** Moves a path that is written with pairs, H and V. */
const moved = (path: string, dx: number, dy: number) =>
    path.replace(PAIR, (_, x, y) => `${(+x + dx).toFixed(1)} ${(+y + dy).toFixed(1)}`).replace(/H(-?\d+(?:\.\d+)?)/g, (_, x) => `H${(+x + dx).toFixed(1)}`).replace(/V(-?\d+(?:\.\d+)?)/g, (_, y) => `V${(+y + dy).toFixed(1)}`);

export function draw(folk: Kinfolk): Drawing {
    const blocks = inRows(folk)
        .map((block) => drawBlock(block, folk))
        .sort((a, b) => b.cards.size - a.cards.size);
    const cards = new Map<string, Box>();
    const couples: Couple[] = [];
    const descents: Descent[] = [];

    // The families that nothing joins, in lines like the words of a page.
    const area = blocks.reduce((sum, b) => sum + (b.box.w + BLOCK_GAP) * (b.box.h + BLOCK_GAP), 0);
    const wide = Math.max(Math.sqrt(area * 1.7), ...blocks.map((b) => b.box.w));
    let [x, y, tall, right] = [0, 0, 0, 0];
    for (const b of blocks) {
        if (x > 0 && x + b.box.w > wide) (x = 0), (y += tall + BLOCK_GAP), (tall = 0);
        const [dx, dy] = [x - b.box.x, y - b.box.y];
        for (const [id, c] of b.cards) cards.set(id, { ...c, x: c.x + dx, y: c.y + dy });
        for (const c of b.couples) couples.push({ ...c, path: moved(c.path, dx, dy), at: { x: c.at.x + dx, y: c.at.y + dy } });
        for (const d of b.descents) descents.push({ ...d, path: moved(d.path, dx, dy) });
        x += b.box.w + BLOCK_GAP;
        right = Math.max(right, x - BLOCK_GAP);
        tall = Math.max(tall, b.box.h);
    }
    const loose = folk.loose.flatMap((l: Loose): LooseLine[] => {
        const [a, b] = [cards.get(l.from), cards.get(l.to)];
        return a && b ? [{ id: l.id, people: [l.from, l.to], label: l.label, ...curve(a, b) }] : [];
    });
    return { cards, couples, descents, loose, box: { x: 0, y: 0, w: right, h: y + tall } };
}
