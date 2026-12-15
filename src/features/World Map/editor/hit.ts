/// What is under the pointer, and the frame around what is selected.

import type { P } from "../engine/pen";
import { wayOf } from "../engine/scene/lines";
import { pinBoxes, type PlaceInfo } from "../engine/scene/pins";
import { labelBox } from "../engine/scene/text";
import { boxOf, inOrder, inside, type Box, type Pictures } from "../engine/scene/things";
import type { Theme } from "../engine/themes";
import type { Found, Ids } from "../lib/edit";
import type { MapLabel, WorldMap } from "../lib/model";

export interface Sight {
    map: WorldMap;
    theme: Theme;
    pictures: Pictures;
    places: ReadonlyMap<string, PlaceInfo>;
}

const pen = new OffscreenCanvas(1, 1).getContext("2d") as unknown as CanvasRenderingContext2D;

export function boxOfLabel(label: MapLabel, theme: Theme): Box {
    const { w, h, dy } = labelBox(pen, label, theme);
    const a = (label.turn * Math.PI) / 180;
    return { cx: label.x - Math.sin(a) * dy, cy: label.y + Math.cos(a) * dy, w, h, turn: label.turn };
}

export function distanceTo(way: readonly P[], x: number, y: number): number {
    let best = Infinity;
    for (let i = 1; i < way.length; i++) {
        const [ax, ay] = way[i - 1];
        const [bx, by] = way[i];
        const dx = bx - ax;
        const dy = by - ay;
        const len = dx * dx + dy * dy;
        const k = len ? Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / len)) : 0;
        best = Math.min(best, Math.hypot(x - ax - dx * k, y - ay - dy * k));
    }
    return best;
}

/** The one on top at a point. `reach` is how near is near enough. */
export function hit({ map, theme, pictures, places }: Sight, x: number, y: number, reach: number): Found | null {
    const hidden = new Set(map.hidden);
    if (!hidden.has("labels")) for (const label of [...map.labels].reverse()) if (inside(boxOfLabel(label, theme), x, y, reach * 0.3)) return { type: "label", item: label };
    if (!hidden.has("pins")) {
        for (const pin of [...map.pins].sort((a, b) => b.y - a.y)) if (pinBoxes(pen, pin, places.get(pin.place), theme, pictures).some((box) => inside(box, x, y, reach * 0.4))) return { type: "pin", item: pin };
    }
    const near = (regions: boolean): Found | null => {
        if (hidden.has(regions ? "regions" : "lines")) return null;
        let best: Found | null = null;
        let least = Infinity;
        for (const line of map.lines) {
            if ((line.kind === "region") !== regions) continue;
            const d = distanceTo(wayOf(line), x, y) - line.width * 0.5;
            if (d < reach && d < least) (least = d), (best = { type: "line", item: line });
        }
        return best;
    };
    // A thin road under a wood could not be reached if the wood went first.
    const line = near(false);
    if (line) return line;
    if (!hidden.has("things")) {
        const things = inOrder(map.things);
        for (let i = things.length - 1; i >= 0; i--) {
            const box = boxOf(things[i], pictures);
            // The corners of a drawing are empty.
            if (inside({ ...box, w: box.w * 0.9, h: box.h * 0.94 }, x, y, reach * 0.3)) return { type: "thing", item: things[i] };
        }
    }
    return near(true);
}

/** The frame of each selected thing. */
export function boxesOf({ map, theme, pictures, places }: Sight, ids: Ids): Box[] {
    if (!ids.size) return [];
    const boxes: Box[] = [];
    for (const thing of map.things) if (ids.has(thing.id)) boxes.push(boxOf(thing, pictures));
    for (const label of map.labels) if (ids.has(label.id)) boxes.push(boxOfLabel(label, theme));
    for (const pin of map.pins) if (ids.has(pin.place)) boxes.push(around(pinBoxes(pen, pin, places.get(pin.place), theme, pictures))!);
    for (const line of map.lines) if (ids.has(line.id)) boxes.push(aroundPoints(wayOf(line), line.width / 2));
    return boxes;
}

function aroundPoints(points: readonly P[], margin: number): Box {
    const xs = points.map((p) => p[0]);
    const ys = points.map((p) => p[1]);
    const [l, r, t, b] = [Math.min(...xs) - margin, Math.max(...xs) + margin, Math.min(...ys) - margin, Math.max(...ys) + margin];
    return { cx: (l + r) / 2, cy: (t + b) / 2, w: r - l, h: b - t, turn: 0 };
}

export function cornersOf({ cx, cy, w, h, turn }: Box): P[] {
    const a = (turn * Math.PI) / 180;
    return ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([i, j]): P => {
        const x = (i * w) / 2;
        const y = (j * h) / 2;
        return [cx + x * Math.cos(a) - y * Math.sin(a), cy + x * Math.sin(a) + y * Math.cos(a)];
    });
}

/** One frame for all of them. A single one keeps its turn. */
export function around(boxes: readonly Box[]): Box | null {
    if (boxes.length < 2) return boxes[0] ?? null;
    return aroundPoints(boxes.flatMap(cornersOf), 0);
}

/** What is inside a rectangle drawn with the pointer. */
export function within(sight: Sight, [ax, ay]: P, [bx, by]: P): Set<string> {
    const [l, r, t, b] = [Math.min(ax, bx), Math.max(ax, bx), Math.min(ay, by), Math.max(ay, by)];
    const has = (x: number, y: number) => x >= l && x <= r && y >= t && y <= b;
    const { map, pictures } = sight;
    const hidden = new Set(map.hidden);
    const ids = new Set<string>();
    if (!hidden.has("things")) for (const x of map.things) (({ cx, cy }) => has(cx, cy) && ids.add(x.id))(boxOf(x, pictures));
    if (!hidden.has("labels")) for (const x of map.labels) if (has(x.x, x.y)) ids.add(x.id);
    if (!hidden.has("pins")) for (const x of map.pins) if (has(x.x, x.y)) ids.add(x.place);
    for (const x of map.lines) if (!hidden.has(x.kind === "region" ? "regions" : "lines") && x.points.every(([px, py]) => has(px, py))) ids.add(x.id);
    return ids;
}
