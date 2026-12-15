/// The maps of the world of the story.
///
/// Mirrors `src-tauri/src/atlas/` and `src-tauri/src/commands/atlas.rs`. What
/// Rust leaves out when it is the usual value is put back in
/// `features/World Map/lib/open.ts`.

import { invoke } from "@tauri-apps/api/core";
import type { MapAbout } from "./relationships";

/** Any map of the workspace: the two of `MapAbout`, the ones of here, or the
 *  family tree. */
export type AnyMap = MapAbout | "world" | "family" | "library";

/** A point of a map, in its own units. */
export type MapPoint = readonly [x: number, y: number];

/** Something drawn on the map. */
export interface Thing {
    id: string;
    /** A drawing of the app, or `own:<asset>` for a picture of the user. */
    stamp: string;
    /** Which of the shapes of the drawing. */
    variant: number;
    /** Where its foot is. */
    x: number;
    y: number;
    /** Width in map units. */
    size: number;
    /** In degrees. */
    turn: number;
    flip: boolean;
    color: string | null;
    opacity: number;
}

export interface MapLabel {
    id: string;
    text: string;
    x: number;
    y: number;
    size: number;
    turn: number;
    /** How much the line of text bends: from -1 to 1. */
    bend: number;
    /** Extra room between letters, in hundredths of the size. */
    spacing: number;
    /** Empty for the one of the style of the map. */
    font: string;
    color: string | null;
    bold: boolean;
    italic: boolean;
    caps: boolean;
}

export type LineKind = "river" | "road" | "trail" | "wall" | "border" | "rail" | "sea" | "region";

export interface MapLine {
    id: string;
    kind: LineKind;
    points: MapPoint[];
    width: number;
    color: string | null;
    name: string;
    /** Corners instead of a curve. */
    straight: boolean;
}

/** A place of the book on the map. */
export interface Pin {
    /** The sheet of the place. */
    place: string;
    x: number;
    y: number;
    /** A drawing for it; empty for the one of its type. */
    stamp: string;
    size: number;
    label: boolean;
}

export interface OwnStamp {
    asset: string;
    name: string;
}

export interface Backdrop {
    asset: string;
    opacity: number;
    /** It is the map itself: the ground is not drawn. */
    alone: boolean;
}

export interface MapLook {
    style: string;
    seed: number;
    /** Detail added to the coast, from 0 to 1. */
    rough: number;
    marks: "auto" | "none" | "ripples" | "strokes" | "steps";
    torn: boolean;
    grid: "none" | "square" | "hex";
    /** Between two flat sides of a cell, in map units. What is drawn comes
     *  from `gridLength` when the map has a scale: this one is written for the
     *  versions that do not know it. */
    gridSize: number;
    /** The same in the world, in the unit of the map; 0 when it has no scale. */
    gridLength: number;
    /** The scale bar says how long a cell is. */
    gridNote: boolean;
    frame: "none" | "line" | "bars" | "corners";
    scaleBar: "none" | "tl" | "tr" | "bl" | "br";
}

export interface Stop {
    id: string;
    /** A place of the book, or nothing for a point of the road. */
    place: string | null;
    x: number;
    y: number;
    /** The event that happens there. */
    event: string | null;
    /** Days spent before going on. */
    wait: number;
    /** How one gets here from the stop before. */
    by: string;
    /** The road from the stop before, without its ends. */
    way: MapPoint[];
}

export interface Journey {
    id: string;
    name: string;
    color: string;
    /** Sheets of the characters that travel. */
    who: string[];
    stops: Stop[];
}

export interface WorldMap {
    id: string;
    name: string;
    /** The place that this map shows from the inside. */
    place: string | null;
    width: number;
    height: number;
    /** How long the width of the map is in the world, and in what. */
    across: number;
    unit: string;
    /** Picture where the ground is kept. */
    ground: string | null;
    backdrop: Backdrop | null;
    look: MapLook;
    things: Thing[];
    labels: MapLabel[];
    lines: MapLine[];
    pins: Pin[];
    journeys: Journey[];
    own: OwnStamp[];
    hidden: string[];
}

/** A way of travelling and how far it goes in a day. */
export interface TravelMode {
    id: string;
    name: string;
    perDay: number;
    unit: string;
    /** Where it can go. */
    medium: "land" | "sea" | "air";
}

/** How the dates of the story are counted. */
export interface Calendar {
    /** `real` is the one of every day; `own` is the one of the book. */
    kind: "real" | "own";
    months: { name: string; days: number }[];
}

export interface Atlas {
    maps: WorldMap[];
    modes: TravelMode[];
    /** The way of travelling of those whose journey is not drawn. */
    usual: string;
    calendar: Calendar;
}

export type TravelRules = Pick<Atlas, "modes" | "usual" | "calendar">;

export const atlasApi = {
    getAtlas: (): Promise<Atlas> => invoke("get_atlas"),
    /** Store a map, new or not. */
    saveWorldMap: (map: WorldMap): Promise<void> => invoke("save_world_map", { map }),
    deleteWorldMap: (id: string): Promise<void> => invoke("delete_world_map", { id }),
    /** What all the maps share. */
    saveTravelRules: (rules: TravelRules): Promise<void> => invoke("save_travel_rules", { rules }),
    /** Save a picture where the user chooses; null when they cancel. */
    exportWorldMap: (picture: Uint8Array, name: string, type: "image/png" | "image/jpeg"): Promise<string | null> =>
        invoke("export_world_map", picture, { headers: { "x-name": encodeURIComponent(name), "x-type": type } }),
};
