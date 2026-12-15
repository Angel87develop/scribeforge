/// The relationships between characters, between places or between any other
/// sheets, and the map that shows each of them.
///
/// Mirrors `src-tauri/src/relationships/` and
/// `src-tauri/src/commands/relationships.rs`.

import { invoke } from "@tauri-apps/api/core";

/** What a map is about: the sheets that are its cards. `type:` goes before the
 *  id of a type of sheet. */
export type MapAbout = "characters" | "places" | "everything" | `type:${string}`;

/** Kept in the sheet of the one it starts from. */
export interface Relationship {
    id: string;
    from: string;
    to: string;
    /** What `from` is to `to`: "mother", "capital of". */
    label: string;
    /** What `to` is to `from`, when it is something else: "daughter". */
    back: string;
    /** It goes both ways. */
    mutual: boolean;
    /** Family, love, route, border… Decides the colour. */
    kind: string;
    /** CSS hex colour; empty for the one of its kind. */
    color: string;
    line: LineStyle;
    note: string;
}

/** Empty for the usual one: dashes for relationships, solid for arrows. */
export type LineStyle = "" | "solid" | "dashed" | "dotted";

/** Top left corner of a card. */
export interface Position {
    x: number;
    y: number;
    hidden?: boolean;
}

export interface MapTask {
    text: string;
    done: boolean;
}

/** Colours are CSS hex; empty for the default of each kind. */
export type ItemContent =
    | { kind: "note"; text: string; color: string }
    | { kind: "text"; text: string; color: string; size: number }
    | { kind: "quote"; text: string; author: string; design: string }
    | { kind: "tasks"; title: string; tasks: MapTask[] }
    | { kind: "palette"; title: string; colors: string[] }
    | { kind: "shape"; shape: string; text: string; color: string; filled: boolean }
    | { kind: "image"; image: string }
    /** x and y of each point, as fractions of the size. */
    | { kind: "drawing"; points: number[]; color: string; size: number }
    | { kind: "document"; document: string };

export type MapItem = ItemContent & { id: string; x: number; y: number; width: number; height: number };
export type ItemOf<K extends ItemContent["kind"]> = Extract<MapItem, { kind: K }>;

/** An arrow with a note, a picture… at one end at least. */
export interface MapArrow {
    id: string;
    from: string;
    to: string;
    label: string;
    color: string;
    line: LineStyle;
    /** A point at both ends. */
    mutual: boolean;
}

export interface RelationshipMap {
    /** The cards, by the id of their sheet: places, on the map of places. */
    characters: Record<string, Position>;
    /** How far from the straight line the middle of a relationship or arrow
     *  is, when the user moved it. */
    bends: Record<string, number>;
    /** From the one at the back to the one at the front. */
    items: MapItem[];
    arrows: MapArrow[];
    background?: string;
}

export interface RelationshipMapDto {
    map: RelationshipMap;
    relationships: Relationship[];
}

export const relationshipApi = {
    getRelationshipMap: (about: MapAbout): Promise<RelationshipMapDto> => invoke("get_relationship_map", { about }),
    /** The relationships alone. */
    listRelationships: (about: MapAbout): Promise<Relationship[]> => invoke("list_relationships", { about }),
    saveRelationshipMap: (about: MapAbout, data: RelationshipMapDto): Promise<void> =>
        invoke("save_relationship_map", { about, map: data.map, relationships: data.relationships }),
    /** Save a PNG data URL where the user chooses; null when they cancel. */
    exportRelationshipMap: (dataUrl: string, name: string): Promise<string | null> =>
        invoke("export_relationship_map", { dataUrl, name }),
};
