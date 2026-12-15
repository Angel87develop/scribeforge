/// How each tool is set. Remembered on this computer for every map.

import type { LineKind } from "../lib/model";

export type ToolId = "hand" | "select" | "land" | "terrain" | "stamps" | "lines" | "text" | "places" | "journeys" | "ruler" | "eraser";

export interface Settings {
    land: {
        act: "add" | "remove" | "soften";
        shape: "brush" | "box" | "oval" | "lasso" | "bucket";
        /** Width of the brush, in map units. */
        size: number;
        rough: number;
    };
    terrain: {
        /** Position in `TERRAINS`; -1 for grass on land and open sea. */
        index: number;
        size: number;
        strength: number;
        soft: number;
    };
    stamps: {
        /** The ones to choose from, at random. */
        chosen: string[];
        group: string;
        /** One with each click, or many under a brush. */
        way: "one" | "many";
        /** Over the usual size of each one. */
        scale: number;
        /** How different their sizes are, from 0 to 1. */
        vary: number;
        flip: boolean;
        turn: number;
        color: string | null;
        /** Width of the brush, and how close they grow. */
        spread: number;
        density: number;
        /** They do not go into the water, or the ships on land. */
        careful: boolean;
    };
    lines: { kind: LineKind; width: Record<LineKind, number>; color: string | null; straight: boolean };
    text: { size: number; bend: number; spacing: number; font: string; color: string | null; bold: boolean; italic: boolean; caps: boolean };
    eraser: { size: number; things: boolean; lines: boolean; labels: boolean };
    journeys: { by: string; roads: boolean };
}

export const SETTINGS: Settings = {
    land: { act: "add", shape: "brush", size: 260, rough: 0.6 },
    terrain: { index: 7, size: 260, strength: 1, soft: 0.5 },
    stamps: { chosen: ["mountain"], group: "relief", way: "one", scale: 1, vary: 0.2, flip: true, turn: 0, color: null, spread: 320, density: 0.5, careful: true },
    lines: { kind: "river", width: { river: 16, road: 10, trail: 10, wall: 16, border: 12, rail: 14, sea: 10, region: 16 }, color: null, straight: false },
    text: { size: 90, bend: 0, spacing: 4, font: "", color: null, bold: false, italic: false, caps: false },
    eraser: { size: 160, things: true, lines: false, labels: false },
    journeys: { by: "horse", roads: true },
};

const KEY = "sf.world.tools";

export function readSettings(): Settings {
    try {
        const kept = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<Settings>;
        return Object.fromEntries(Object.entries(SETTINGS).map(([tool, usual]) => [tool, { ...usual, ...kept[tool as keyof Settings] }])) as unknown as Settings;
    } catch {
        return SETTINGS;
    }
}

export const keepSettings = (settings: Settings) => localStorage.setItem(KEY, JSON.stringify(settings));
