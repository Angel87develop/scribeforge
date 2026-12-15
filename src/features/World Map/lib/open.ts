/// New maps, and the ones of the project with the usual values that the file
/// leaves out.

import { roundLength, tidy, withCell } from "./distance";
import type { Atlas, Calendar, MapLook, TravelMode, WorldMap } from "./model";

export const LOOK: MapLook = {
    style: "painted",
    seed: 1,
    rough: 0.8,
    marks: "auto",
    torn: false,
    grid: "none",
    gridSize: 200,
    gridLength: 0,
    gridNote: false,
    frame: "none",
    scaleBar: "none",
};

/** Shapes of the sheet, in map units. */
export const SHEETS = [
    { id: "wide", name: "Landscape", width: 4000, height: 3000 },
    { id: "long", name: "Wide", width: 5200, height: 2925 },
    { id: "square", name: "Square", width: 3600, height: 3600 },
    { id: "tall", name: "Portrait", width: 3000, height: 4000 },
] as const;

export interface NewMap {
    name: string;
    place: string | null;
    width: number;
    height: number;
    across: number;
    unit: string;
    style: string;
}

export function blankMap(made: NewMap): WorldMap {
    const map = blankSheet(made);
    // A cell of about a twentieth of the width, as long as a round number.
    return map.across > 0 ? { ...map, look: withCell(map, roundLength(map.across / 20)) } : map;
}

const blankSheet = ({ style, ...rest }: NewMap): WorldMap => ({
    ...rest,
    id: crypto.randomUUID(),
    ground: null,
    backdrop: null,
    look: { ...LOOK, style, seed: 1 + Math.floor(Math.random() * 9999), torn: style === "parchment", scaleBar: "bl" },
    things: [],
    labels: [],
    lines: [],
    pins: [],
    journeys: [],
    own: [],
    hidden: [],
});

type Loose<T> = { [K in keyof T]?: T[K] };

function openMap(raw: WorldMap): WorldMap {
    const map = openSheet(raw);
    // Made before the cells had a length in the world: the one they showed.
    const { gridLength, gridSize } = map.look;
    if (!(gridLength > 0) && map.across > 0) map.look = { ...map.look, gridLength: tidy((gridSize / map.width) * map.across) };
    return map;
}

function openSheet(raw: WorldMap): WorldMap {
    return {
        ...raw,
        place: raw.place ?? null,
        ground: raw.ground ?? null,
        backdrop: raw.backdrop ?? null,
        look: { ...LOOK, ...Object.fromEntries(Object.entries(raw.look ?? {}).filter(([, v]) => v !== "")) },
        things: raw.things.map((thing) => ({ variant: 0, turn: 0, flip: false, color: null, opacity: 1, ...(thing as Loose<typeof thing>) }) as typeof thing),
        own: raw.own ?? [],
        hidden: raw.hidden ?? [],
    };
}

/** Distances that were usual before engines, and some after them. */
export const MODES: TravelMode[] = [
    { id: "foot", name: "On foot", perDay: 30, unit: "km", medium: "land" },
    { id: "caravan", name: "Caravan", perDay: 20, unit: "km", medium: "land" },
    { id: "horse", name: "On horseback", perDay: 55, unit: "km", medium: "land" },
    { id: "relay", name: "Changing horses", perDay: 160, unit: "km", medium: "land" },
    { id: "river", name: "River boat", perDay: 50, unit: "km", medium: "sea" },
    { id: "ship", name: "By sailing ship", perDay: 150, unit: "km", medium: "sea" },
    { id: "wings", name: "Flying", perDay: 300, unit: "km", medium: "air" },
    { id: "car", name: "By car", perDay: 700, unit: "km", medium: "land" },
    { id: "train", name: "By train", perDay: 1200, unit: "km", medium: "land" },
];

export const CALENDAR: Calendar = { kind: "real", months: [] };

export function openAtlas(raw: Atlas): Atlas {
    return {
        maps: raw.maps.map(openMap),
        modes: raw.modes?.length ? raw.modes.map((mode) => ({ ...mode, medium: mode.medium || "land" })) : MODES,
        usual: raw.usual || "horse",
        calendar: { kind: raw.calendar?.kind === "own" ? "own" : "real", months: raw.calendar?.months ?? [] },
    };
}
