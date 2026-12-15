/// The styles of a map. Changing it changes the whole map at once: the
/// ground, what stands on it, the roads and the letters.

import { LOOKS, mix, type Look } from "./pen";

/** How the ground is drawn: the branch that the shader takes. */
export type GroundKind = "paint" | "ink" | "flat" | "night";
export type SeaMarks = "none" | "ripples" | "strokes" | "steps";

export interface Theme {
    id: string;
    /** English; translated when shown. */
    name: string;
    look: Look;
    kind: GroundKind;
    marks: SeaMarks;
    /** Grass first and then the terrains of the land, in their order: each one
     *  goes from its dark colour to its light one. */
    land: readonly (readonly [string, string])[];
    /** At the coast, further out and in the open. */
    sea: readonly [string, string, string];
    ice: string;
    sand: string;
    /** The line of the coast. */
    coast: string;
    coastWidth: number;
    /** How old the paper looks: 0 for new. */
    age: number;
    ink: string;
    /** Behind the letters. */
    halo: string;
    river: string;
    riverEdge: string;
    road: string;
    roadEdge: string;
    route: string;
    font: string;
}

const SERIF = "'Palatino Linotype', 'Book Antiqua', Palatino, Georgia, serif";

/** The same colours seen through paper. */
const faded = (paper: string, k: number, list: Theme["land"]): Theme["land"] => list.map(([a, b]) => [mix(paper, a, k), mix(paper, b, k)] as const);

const NATURE: Theme["land"] = [
    ["#768f48", "#a0b065"], // grass
    ["#9d9c55", "#c0ba78"], // steppe
    ["#cfae6e", "#ecd5a0"], // desert
    ["#cfdbe4", "#fbfdff"], // snow
    ["#7d756a", "#aba294"], // rock
    ["#4c5f43", "#74805a"], // swamp
    ["#a58f48", "#d4bd69"], // farm
    ["#4a4340", "#776b64"], // ash
    ["#4b6a37", "#708a4a"], // woods
    ["#2f5d35", "#4f8545"], // jungle
];

const INK = LOOKS.ink;
const GOLD = LOOKS.gold;

const recolor = (look: Look, change: (stuff: string, color: string) => string) =>
    Object.fromEntries(Object.entries(look.colors).map(([k, v]) => [k, change(k, v)])) as Look["colors"];

const PRINT: Look = {
    ...INK,
    line: "#1d1b19",
    width: 1.45,
    hand: 1,
    colors: recolor(INK, (k) => (k === "dark" ? "#2a2725" : k === "cloth" || k === "roof" ? "#e6d9d3" : "#fdfcf8")),
};
const NEON: Look = { ...GOLD, line: "#6fe3f2", width: 1.2, hand: 0, colors: recolor(GOLD, (k, v) => (k === "dark" ? "#6fe3f2" : mix("#0b1c2c", v, 0.2))) };

export const THEMES: readonly Theme[] = [
    {
        id: "painted",
        name: "Painted",
        look: LOOKS.paint,
        kind: "paint",
        marks: "ripples",
        land: NATURE,
        sea: ["#86bdbf", "#4b8fa6", "#2f6a87"],
        ice: "#e4f0f5",
        sand: "#dcc792",
        coast: "#3d3323",
        coastWidth: 3.2,
        age: 0,
        ink: "#2f241a",
        halo: "#f6ecd3",
        river: "#5d9db0",
        riverEdge: "#35586b",
        road: "#cfb27c",
        roadEdge: "#6a5232",
        route: "#b3261e",
        font: SERIF,
    },
    {
        id: "parchment",
        name: "Parchment",
        look: INK,
        kind: "ink",
        marks: "strokes",
        land: faded("#ecdab2", 0.22, NATURE),
        sea: ["#dcc79b", "#d3bd8f", "#c9b182"],
        ice: "#f1e6cb",
        sand: "#e6d0a0",
        coast: "#4a3320",
        coastWidth: 3.4,
        age: 1,
        ink: "#43301f",
        halo: "#eddcb5",
        river: "#7a6145",
        riverEdge: "#4a3320",
        road: "#5a4029",
        roadEdge: "#5a4029",
        route: "#a3281c",
        font: SERIF,
    },
    {
        id: "print",
        name: "Engraving",
        look: PRINT,
        kind: "ink",
        marks: "ripples",
        land: faded("#fbf9f3", 0.1, NATURE),
        sea: ["#f3f0e8", "#f1eee6", "#efebe2"],
        ice: "#ffffff",
        sand: "#f6f2e6",
        coast: "#1d1b19",
        coastWidth: 3,
        age: 0.12,
        ink: "#1d1b19",
        halo: "#fbf9f3",
        river: "#1d1b19",
        riverEdge: "#1d1b19",
        road: "#1d1b19",
        roadEdge: "#1d1b19",
        route: "#b3261e",
        font: SERIF,
    },
    {
        id: "atlas",
        name: "Atlas",
        look: LOOKS.flat,
        kind: "flat",
        marks: "steps",
        land: faded("#f7f5ee", 0.5, [["#dfe6cf", "#dfe6cf"], ...NATURE.slice(1)]),
        sea: ["#c3dfec", "#a9cfe1", "#8fbfd6"],
        ice: "#eef6fa",
        sand: "#f0e6c8",
        coast: "#5f7f90",
        coastWidth: 1.8,
        age: 0,
        ink: "#333c44",
        halo: "#ffffff",
        river: "#78b0cc",
        riverEdge: "#78b0cc",
        road: "#ffffff",
        roadEdge: "#a38f6d",
        route: "#c8322b",
        font: "'Segoe UI', system-ui, sans-serif",
    },
    {
        id: "night",
        name: "Night chart",
        look: GOLD,
        kind: "night",
        marks: "ripples",
        land: faded("#1c2c49", 0.16, NATURE),
        sea: ["#14213a", "#101b31", "#0c1527"],
        ice: "#33445f",
        sand: "#2a3857",
        coast: "#d9b76a",
        coastWidth: 2.6,
        age: 0,
        ink: "#ecd59b",
        halo: "#111c32",
        river: "#7f9cc0",
        riverEdge: "#7f9cc0",
        road: "#b89a5c",
        roadEdge: "#b89a5c",
        route: "#ff8f6b",
        font: SERIF,
    },
    {
        id: "neon",
        name: "Star chart",
        look: NEON,
        kind: "night",
        marks: "steps",
        land: faded("#0f2a3d", 0.14, NATURE),
        sea: ["#081827", "#06121f", "#040d18"],
        ice: "#1c4258",
        sand: "#12364b",
        coast: "#55d6ea",
        coastWidth: 2.2,
        age: 0,
        ink: "#c9f5fb",
        halo: "#06121f",
        river: "#3f8fd0",
        riverEdge: "#3f8fd0",
        road: "#4fb3a5",
        roadEdge: "#4fb3a5",
        route: "#ffb454",
        font: "'Bahnschrift', 'Segoe UI', sans-serif",
    },
];

export const themeOf = (id: string): Theme => THEMES.find((theme) => theme.id === id) ?? THEMES[0];
