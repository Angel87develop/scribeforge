/// What is drawn on the map and where: the cards and items that the
/// filters let through, and the lines between them with their labels, all
/// while something is being dragged too.

import { useMemo, useRef } from "react";
import type { LineStyle, MapItem, RelationshipMapDto } from "../../../shared/ipc";
import { CARD, curveBetween, grow, middleOf, overlap, type Box, type Curve, type Point } from "../lib/geometry";
import { colorOf, describe, findKind } from "../lib/kinds";
import type { Card } from "../lib/subjects";

export interface Filters {
    /** Kinds of relationship that are not drawn. */
    hiddenKinds: string[];
    /** Names of the relationships. */
    labels: boolean;
    /** Cards without relationships too. */
    everybody: boolean;
    /** Notes, pictures… */
    board: boolean;
}

/** What a gesture is changing, before it is stored. */
export interface Live {
    moving?: { ids: ReadonlySet<string>; dx: number; dy: number };
    sizing?: { id: string; box: Box };
    bending?: { id: string; bend: number };
    joining?: { from: string; at: Point; target: string | null };
    marquee?: Box;
    /** x and y of each point. */
    stroke?: number[];
    erased?: ReadonlySet<string>;
    /** Cards on their way to a new place. */
    places?: ReadonlyMap<string, Point>;
}

export interface Link {
    id: string;
    from: string;
    to: string;
    color: string;
    line: LineStyle;
    mutual: boolean;
    text: string;
    /** An arrow to or from a note, a picture… */
    arrow: boolean;
    curve: Curve;
    label: Point;
}

export interface Scene {
    cast: Card[];
    items: MapItem[];
    boxes: ReadonlyMap<string, Box>;
    links: Link[];
}

/** Items that frame the cards: they go under them, the rest over them. */
export const BEHIND: ReadonlySet<string> = new Set(["shape", "image"]);

const EMPTY: Scene = { cast: [], items: [], boxes: new Map(), links: [] };

/** Where a label may go along its line, best first. */
const SLOTS = [0.5, 0.42, 0.58, 0.35, 0.65, 0.28, 0.72, 0.21, 0.79];
const LABEL_HEIGHT = 20;
/** Room of a label besides its text; the widest it can be. */
const LABEL_EXTRA = 28;
export const LABEL_MOST = 220;
/** Distance between two lines that join the same cards. */
const SPREAD = 40;

let pen: CanvasRenderingContext2D | null = null;
const widths = new Map<string, number>();

function labelWidth(text: string): number {
    if (!text) return 18;
    let w = widths.get(text);
    if (w === undefined) {
        pen ??= document.createElement("canvas").getContext("2d");
        if (pen) pen.font = '600 11px "Segoe UI", sans-serif';
        w = Math.min(LABEL_MOST, (pen?.measureText(text).width ?? text.length * 6) + LABEL_EXTRA);
        widths.set(text, w);
    }
    return w;
}

/** The bend of a line as it is stored: the same from both ends. */
export const signed = (from: string, to: string, bend: number) => (from < to ? bend : -bend);

export function useScene(
    data: RelationshipMapDto | null,
    cards: Card[] | null,
    filters: Filters,
    live: Live,
): Scene {
    /** Where each label was; it stays there while something is dragged. */
    const slots = useRef(new Map<string, number>());

    const shown = useMemo(() => {
        if (!data || !cards) return null;
        const { map, relationships } = data;
        const related = new Set(relationships.flatMap((r) => [r.from, r.to]));
        const cast = cards.filter((c) => {
            const p = map.characters[c.id];
            return p && !p.hidden && (filters.everybody || related.has(c.id));
        });
        const items = filters.board ? map.items : [];
        const boxes = new Map<string, Box>();
        for (const c of cast) boxes.set(c.id, { x: map.characters[c.id].x, y: map.characters[c.id].y, ...CARD });
        for (const i of items) boxes.set(i.id, { x: i.x, y: i.y, w: i.width, h: i.height });

        const links: Omit<Link, "curve" | "label">[] = [];
        for (const r of relationships) {
            if (!boxes.has(r.from) || !boxes.has(r.to) || filters.hiddenKinds.includes(findKind(r.kind).id)) continue;
            const { id, from, to, mutual, line } = r;
            links.push({ id, from, to, mutual, line: line || "dashed", color: colorOf(r), text: describe(r), arrow: false });
        }
        for (const a of map.arrows) {
            if (!boxes.has(a.from) || !boxes.has(a.to)) continue;
            links.push({ ...a, line: a.line || "solid", text: a.label, arrow: true });
        }
        return { cast, items, boxes, links };
    }, [data, cards, filters]);

    const boxes = useMemo(() => {
        if (!shown) return EMPTY.boxes;
        const { moving, sizing, places } = live;
        if (!moving && !sizing && !places) return shown.boxes;
        const out = new Map(shown.boxes);
        for (const id of moving?.ids ?? []) {
            const b = out.get(id);
            if (b && moving) out.set(id, { ...b, x: b.x + moving.dx, y: b.y + moving.dy });
        }
        for (const [id, p] of places ?? []) if (out.has(id)) out.set(id, { ...p, ...CARD });
        if (sizing && out.has(sizing.id)) out.set(sizing.id, sizing.box);
        return out;
    }, [shown, live]);

    const { bending } = live;
    const links = useMemo(() => {
        if (!shown || !data) return EMPTY.links;
        const between = new Map<string, string[]>();
        for (const l of shown.links) {
            const pair = [l.from, l.to].sort().join();
            between.set(pair, [...(between.get(pair) ?? []), l.id]);
        }
        const out: Link[] = [];
        for (const l of shown.links) {
            const a = boxes.get(l.from)!;
            const b = boxes.get(l.to)!;
            const same = between.get([l.from, l.to].sort().join())!;
            let bend = bending?.id === l.id ? bending.bend : data.map.bends[l.id];
            if (bend === undefined) {
                const p = middleOf(a);
                const q = middleOf(b);
                const relaxed = l.arrow ? 0 : Math.min(42, Math.hypot(p.x - q.x, p.y - q.y) * 0.1);
                bend = relaxed + (same.indexOf(l.id) - (same.length - 1) / 2) * SPREAD;
            }
            const curve = curveBetween(a, b, signed(l.from, l.to, bend));
            if (curve) out.push({ ...l, curve, label: { x: 0, y: 0 } });
        }

        // Each label takes the first place of its line where it covers no
        // card, no note and no other label.
        const still = boxes === shown.boxes && !bending;
        const behind = new Set(shown.items.filter((i) => BEHIND.has(i.kind)).map((i) => i.id));
        const solid = [...boxes.entries()].filter(([id]) => !behind.has(id)).map(([, b]) => b);
        const taken: Box[] = [];
        const next = new Map<string, number>();
        for (const l of out) {
            const w = labelWidth(l.text);
            const boxAt = (slot: number): Box => {
                const p = l.curve.at(l.curve.from + (l.curve.to - l.curve.from) * slot);
                return { x: p.x - w / 2, y: p.y - LABEL_HEIGHT / 2, w, h: LABEL_HEIGHT };
            };
            let slot = slots.current.get(l.id) ?? 0.5;
            if (still || !slots.current.has(l.id)) {
                let least = Infinity;
                for (const s of SLOTS) {
                    const b = grow(boxAt(s), 2);
                    const covered = solid.reduce((n, c) => n + overlap(b, c), 0) + taken.reduce((n, c) => n + overlap(b, c), 0);
                    if (covered < least) {
                        least = covered;
                        slot = s;
                    }
                    if (covered === 0) break;
                }
            }
            next.set(l.id, slot);
            const b = boxAt(slot);
            taken.push(b);
            l.label = { x: b.x + w / 2, y: b.y + LABEL_HEIGHT / 2 };
        }
        slots.current = next;
        return out;
    }, [shown, boxes, bending, data]);

    return useMemo(
        () => (shown ? { cast: shown.cast, items: shown.items, boxes, links } : EMPTY),
        [shown, boxes, links],
    );
}

/** A thing and everything it is joined to; null when there is nothing to
 *  point out. */
export function litBy(scene: Scene, id: string | null): ReadonlySet<string> | null {
    if (!id) return null;
    const line = scene.links.find((l) => l.id === id);
    if (line) return new Set([id, line.from, line.to]);
    if (!scene.boxes.has(id)) return null;
    const lit = new Set([id]);
    for (const l of scene.links) {
        if (l.from !== id && l.to !== id) continue;
        lit.add(l.id);
        lit.add(l.from);
        lit.add(l.to);
    }
    // A note joined to nothing has nothing to point out.
    return lit.size > 1 || scene.cast.some((c) => c.id === id) ? lit : null;
}
