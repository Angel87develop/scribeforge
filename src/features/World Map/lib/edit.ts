/// Changes of a map. Each one returns another map and leaves the one given as
/// it was, so going back is only keeping the one before.

import type { MapLabel, MapLine, MapPoint, Pin, Stop, Thing } from "../../../shared/ipc/atlas";
import type { WorldMap } from "./model";

/** What can be selected. A place is told by the id of its sheet, and the rest
 *  by its own. */
export type Found =
    | { type: "thing"; item: Thing }
    | { type: "label"; item: MapLabel }
    | { type: "line"; item: MapLine }
    | { type: "pin"; item: Pin };

export type Ids = ReadonlySet<string>;
export const NOTHING: Ids = new Set();

export function find(map: WorldMap, id: string): Found | null {
    const thing = map.things.find((x) => x.id === id);
    if (thing) return { type: "thing", item: thing };
    const label = map.labels.find((x) => x.id === id);
    if (label) return { type: "label", item: label };
    const line = map.lines.find((x) => x.id === id);
    if (line) return { type: "line", item: line };
    const pin = map.pins.find((x) => x.place === id);
    return pin ? { type: "pin", item: pin } : null;
}

const whole = (v: number) => Math.round(v * 10) / 10;
const shift = ([x, y]: MapPoint, dx: number, dy: number): MapPoint => [whole(x + dx), whole(y + dy)];

/** Only the lists where something changes are new. */
function patchAll(map: WorldMap, ids: Ids, change: { thing?: (x: Thing) => Thing; label?: (x: MapLabel) => MapLabel; line?: (x: MapLine) => MapLine; pin?: (x: Pin) => Pin }): WorldMap {
    const each = <T>(list: T[], idOf: (x: T) => string, fn: ((x: T) => T) | undefined) => (fn && list.some((x) => ids.has(idOf(x))) ? list.map((x) => (ids.has(idOf(x)) ? fn(x) : x)) : list);
    return {
        ...map,
        things: each(map.things, (x) => x.id, change.thing),
        labels: each(map.labels, (x) => x.id, change.label),
        lines: each(map.lines, (x) => x.id, change.line),
        pins: each(map.pins, (x) => x.place, change.pin),
    };
}

/** The stops of the journeys go with their places. */
function withStops(map: WorldMap): WorldMap {
    const pins = new Map(map.pins.map((pin) => [pin.place, pin]));
    const away = (stop: Stop) => {
        const pin = stop.place ? pins.get(stop.place) : undefined;
        return pin && (pin.x !== stop.x || pin.y !== stop.y) ? pin : null;
    };
    if (!map.journeys.some((j) => j.stops.some(away))) return map;
    return {
        ...map,
        journeys: map.journeys.map((journey) => ({
            ...journey,
            stops: journey.stops.map((stop) => {
                const pin = away(stop);
                return pin ? { ...stop, x: pin.x, y: pin.y } : stop;
            }),
        })),
    };
}

export function moveBy(map: WorldMap, ids: Ids, dx: number, dy: number): WorldMap {
    const put = <T extends { x: number; y: number }>(x: T): T => ({ ...x, x: whole(x.x + dx), y: whole(x.y + dy) });
    return withStops(patchAll(map, ids, { thing: put, label: put, pin: put, line: (x) => ({ ...x, points: x.points.map((p) => shift(p, dx, dy)) }) }));
}

/** Makes things bigger or smaller from a point. */
export function scaleFrom(map: WorldMap, ids: Ids, k: number, [cx, cy]: MapPoint): WorldMap {
    const put = <T extends { x: number; y: number; size: number }>(x: T, most: number, least: number): T => ({ ...x, x: whole(cx + (x.x - cx) * k), y: whole(cy + (x.y - cy) * k), size: Math.min(most, Math.max(least, Math.round(x.size * k * 100) / 100)) });
    const made = patchAll(map, ids, {
        thing: (x) => put(x, 4000, 6),
        label: (x) => put(x, 800, 8),
        pin: (x) => put(x, 12, 0.2),
        line: (x) => ({ ...x, points: x.points.map(([px, py]): MapPoint => [whole(cx + (px - cx) * k), whole(cy + (py - cy) * k)]) }),
    });
    return withStops(made);
}

export function turnBy(map: WorldMap, ids: Ids, degrees: number, [cx, cy]: MapPoint, alone: boolean): WorldMap {
    const a = (degrees * Math.PI) / 180;
    const spin = (x: number, y: number): MapPoint => {
        const dx = x - cx;
        const dy = y - cy;
        return [whole(cx + dx * Math.cos(a) - dy * Math.sin(a)), whole(cy + dx * Math.sin(a) + dy * Math.cos(a))];
    };
    const put = <T extends { x: number; y: number; turn: number }>(x: T): T => {
        const [nx, ny] = alone ? [x.x, x.y] : spin(x.x, x.y);
        return { ...x, x: nx, y: ny, turn: Math.round((((x.turn + degrees + 540) % 360) - 180) * 10) / 10 };
    };
    const made = patchAll(map, ids, {
        thing: put,
        label: put,
        pin: (x) => ({ ...x, ...(([nx, ny]) => ({ x: nx, y: ny }))(spin(x.x, x.y)) }),
        line: (x) => ({ ...x, points: x.points.map(([px, py]) => spin(px, py)) }),
    });
    return withStops(made);
}

export function remove(map: WorldMap, ids: Ids): WorldMap {
    if (!ids.size) return map;
    return {
        ...map,
        things: map.things.filter((x) => !ids.has(x.id)),
        labels: map.labels.filter((x) => !ids.has(x.id)),
        lines: map.lines.filter((x) => !ids.has(x.id)),
        pins: map.pins.filter((x) => !ids.has(x.place)),
    };
}

/** Copies of things, texts and lines. A place is only once on a map. */
export function copiesOf(map: WorldMap, ids: Ids): Pick<WorldMap, "things" | "labels" | "lines"> {
    const copy = <T extends { id: string }>(list: T[]) => list.filter((x) => ids.has(x.id)).map((x) => ({ ...x, id: crypto.randomUUID() }));
    return { things: copy(map.things), labels: copy(map.labels), lines: copy(map.lines) };
}

export const add = (map: WorldMap, made: Partial<Pick<WorldMap, "things" | "labels" | "lines">>): WorldMap => ({
    ...map,
    things: made.things?.length ? [...map.things, ...made.things] : map.things,
    labels: made.labels?.length ? [...map.labels, ...made.labels] : map.labels,
    lines: made.lines?.length ? [...map.lines, ...made.lines] : map.lines,
});

export const patchThings = (map: WorldMap, ids: Ids, patch: Partial<Thing> | ((x: Thing) => Partial<Thing>)) =>
    patchAll(map, ids, { thing: (x) => ({ ...x, ...(typeof patch === "function" ? patch(x) : patch) }) });
export const patchLabels = (map: WorldMap, ids: Ids, patch: Partial<MapLabel>) => patchAll(map, ids, { label: (x) => ({ ...x, ...patch }) });
export const patchLines = (map: WorldMap, ids: Ids, patch: Partial<MapLine>) => patchAll(map, ids, { line: (x) => ({ ...x, ...patch }) });
export const patchPins = (map: WorldMap, ids: Ids, patch: Partial<Pin>) => patchAll(map, ids, { pin: (x) => ({ ...x, ...patch }) });

/** Puts a place on the map, or moves it there. */
export function putPin(map: WorldMap, place: string, x: number, y: number): WorldMap {
    const at = { x: whole(x), y: whole(y) };
    if (map.pins.some((pin) => pin.place === place)) return withStops(patchPins(map, new Set([place]), at));
    return { ...map, pins: [...map.pins, { place, ...at, stamp: "", size: 1, label: true }] };
}

/** To the front or to the back, among those that stand at the same height. */
export function reorder(map: WorldMap, ids: Ids, front: boolean): WorldMap {
    const pick = (list: Thing[]) => {
        const moved = list.filter((x) => ids.has(x.id));
        const rest = list.filter((x) => !ids.has(x.id));
        return front ? [...rest, ...moved] : [...moved, ...rest];
    };
    return { ...map, things: pick(map.things) };
}
