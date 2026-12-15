/// The designs that a cover can start from. Each one has a drawing behind and
/// the texts in their place; afterwards everything can be changed.

import { mix } from "../engine/color";
import type { Design } from "./applyDesign";
import type { CoverText } from "./model";

const CREAM = "#fbf3e0";

/** A label over the dark foot of a landscape. */
function alphaOver(dark: string, light: string): string {
    return mix(dark, light, 0.75);
}

const caps = (font: string, size: number, spacing = 8, rest: Partial<CoverText> = {}): Partial<CoverText> => ({ font, size, spacing, caps: true, ...rest });

export const DESIGNS: Design[] = [
    {
        id: "lighthouse",
        name: "The lighthouse",
        ground: { art: "sea", seed: 7, grain: 0.25 },
        items: (d) => [
            d.text("title", 0, -0.6, 0.84, 0.24, CREAM, { font: d.font("book"), size: 50, leading: 1.02, valign: "bottom" }),
            d.text("subtitle", 0, -0.31, 0.7, 0.05, d.colors[2], { font: d.font("book"), size: 15, italic: true }),
            d.text("author", 0, 0.88, 0.84, 0.05, CREAM, caps(d.font("book"), 17, 14)),
            ...d.rest({ ink: CREAM, title: { font: d.font("book") } }),
        ],
    },
    {
        id: "summit",
        name: "Mountains in the mist",
        ground: { art: "mountains", seed: 3, grain: 0.3 },
        items: (d) => [
            d.text("author", 0, -0.86, 0.8, 0.045, d.colors[2], caps(d.font("sans"), 13, 22)),
            d.text("title", 0, -0.56, 0.84, 0.23, "#ffffff", caps(d.font("light"), 44, 12, { leading: 1.12 })),
            d.shape("line", 0, -0.29, 0.14, 0.01, d.colors[2], { line: 0.5 }),
            d.text("label", 0, 0.9, 0.6, 0.035, alphaOver(d.colors[4], CREAM), caps(d.font("sans"), 10, 20)),
            ...d.rest({ ink: "#ffffff", title: caps(d.font("light"), 15, 12), author: caps(d.font("sans"), 11, 14), plate: d.colors[0], veil: 0.55 }),
        ],
    },
    {
        id: "woods",
        name: "Into the woods",
        ground: { art: "forest", seed: 12, grain: 0.4 },
        items: (d) => [
            d.text("title", 0, -0.5, 0.82, 0.36, "#ffffff", caps(d.font("heavy"), 60, 1, { fit: "fill", leading: 0.9, shadow: 0.35 })),
            d.text("author", 0, 0.87, 0.82, 0.05, "#ffffff", caps(d.font("condensed"), 20, 10)),
            ...d.rest({ ink: "#ffffff", title: caps(d.font("heavy"), 18, 4, { shadow: 0.6 }), author: caps(d.font("condensed"), 13, 6, { shadow: 0.6 }), plate: d.colors[2], veil: 0.72 }),
        ],
    },
    {
        id: "dunes",
        name: "Dunes",
        ground: { art: "dunes", seed: 7, grain: 0.35 },
        items: (d) => [
            d.text("author", 0, -0.87, 0.8, 0.045, mix(d.colors[4], "#000000", 0.35), caps(d.font("sans"), 13, 18)),
            d.text("title", 0, -0.56, 0.86, 0.26, mix(d.colors[4], "#000000", 0.35), { font: d.font("elegant"), size: 54, leading: 1 }),
            ...d.rest({ ink: mix(d.colors[4], "#000000", 0.35), title: { font: d.font("elegant") }, author: caps(d.font("sans"), 11, 10), high: true }),
        ],
    },
    {
        id: "city",
        name: "City at night",
        ground: { art: "city", seed: 5, grain: 0.35 },
        items: (d) => [
            d.text("title", 0, -0.58, 0.86, 0.34, d.colors[4], caps(d.font("condensed"), 60, 1, { bold: true, fit: "fill", leading: 0.9 })),
            d.text("quote", 0, -0.9, 0.86, 0.04, "#ffffff", { font: d.font("sans"), size: 11 }),
            d.text("author", 0, 0.87, 0.84, 0.055, "#ffffff", caps(d.font("condensed"), 22, 10, { bold: true })),
            ...d.rest({ ink: "#ffffff", spineInk: d.colors[4], title: caps(d.font("condensed"), 17, 4, { bold: true }), plate: d.colors[3], veil: 0.55 }),
        ],
    },
    {
        id: "stars",
        name: "Night sky",
        ground: { art: "stars", seed: 4, grain: 0.15 },
        items: (d) => [
            d.text("title", 0, -0.45, 0.8, 0.3, "#ffffff", caps(d.font("book"), 40, 16, { leading: 1.25 })),
            d.shape("ornament:star", 0, -0.08, 0.12, 0.04, "#ffffff"),
            d.text("subtitle", 0, 0.03, 0.7, 0.05, "#ffffff", { font: d.font("book"), size: 14, italic: true }),
            d.text("author", 0, -0.87, 0.8, 0.045, "#ffffff", caps(d.font("book"), 14, 22)),
            ...d.rest({ ink: "#ffffff", title: caps(d.font("book"), 14, 12) }),
        ],
    },
    {
        id: "eclipse",
        name: "Eclipse",
        ground: { art: "eclipse", seed: 9, grain: 0.2 },
        items: (d) => [
            d.text("title", 0, -0.08, 0.48, 0.25, d.colors[2], caps(d.font("light"), 26, 18, { leading: 1.35 })),
            d.text("author", 0, 0.82, 0.8, 0.045, d.colors[2], caps(d.font("sans"), 13, 26)),
            d.text("label", 0, 0.91, 0.8, 0.03, mix(d.colors[0], d.colors[2], 0.6), caps(d.font("sans"), 9, 20)),
            ...d.rest({ ink: d.colors[2], title: caps(d.font("light"), 14, 16), author: caps(d.font("sans"), 10, 16) }),
        ],
    },
    {
        id: "garden",
        name: "Garden",
        ground: { art: "garden", seed: 8, grain: 0.2 },
        items: (d) => [
            d.text("title", 0, -0.14, 0.6, 0.26, d.colors[1], { font: d.font("elegant"), size: 42, leading: 1.02, valign: "bottom" }),
            d.shape("ornament:leaves", 0, 0.18, 0.22, 0.04, d.colors[3]),
            d.text("author", 0, 0.29, 0.56, 0.045, d.colors[1], caps(d.font("book"), 14, 14)),
            ...d.rest({ ink: d.colors[1], title: { font: d.font("elegant") }, wide: 0.54 }),
        ],
    },
    {
        id: "wallpaper",
        name: "Damask",
        ground: { art: "damask", seed: 3, grain: 0.3 },
        items: (d) => [
            d.shape("double", 0, 0, 0.87, 0.91, "gold", { line: 0.9 }),
            d.shape("label", 0, -0.16, 0.66, 0.36, d.colors[0]),
            d.shape("label", 0, -0.16, 0.62, 0.33, "gold", { line: 0.5 }),
            d.text("title", 0, -0.2, 0.54, 0.2, "gold", { font: d.font("elegant"), size: 34, leading: 1.08 }),
            d.text("author", 0, 0.09, 0.5, 0.035, "gold", caps(d.font("book"), 11, 14)),
            d.shape("ornament:crown", 0, 0.66, 0.18, 0.06, "gold"),
            ...d.rest({ ink: "#f3e3b4", spineInk: "gold", title: { font: d.font("elegant") }, plate: d.colors[0] }),
        ],
    },
    {
        id: "waves",
        name: "Waves",
        ground: { art: "waves", seed: 6, grain: 0.25 },
        items: (d) => [
            d.shape("box", 0, -0.22, 0.62, 0.46, d.colors[0]),
            d.shape("frame", 0, -0.22, 0.57, 0.425, d.colors[3], { line: 0.6 }),
            d.text("title", 0, -0.32, 0.5, 0.25, d.colors[1], { font: d.font("book"), size: 36, bold: true, leading: 1.04 }),
            d.text("author", 0, 0.1, 0.5, 0.04, d.colors[3], caps(d.font("sans"), 11, 12)),
            ...d.rest({ ink: d.colors[1], title: { font: d.font("book"), bold: true }, plate: d.colors[0] }),
            d.shape("box", 0, 0, 1, 1, d.colors[0], { panel: "spine" }),
        ],
    },
    {
        id: "marbled",
        name: "Old library",
        ground: { art: "marble", seed: 5, grain: 0.2 },
        items: (d) => [
            // The cloth of the spine goes over both boards.
            d.shape("box", -1 + 0.11, 0, 0.13, 1.2, mix(d.colors[0], "#000000", 0.3)),
            d.shape("box", 1 - 0.11, 0, 0.13, 1.2, mix(d.colors[0], "#000000", 0.3), { panel: "back" }),
            d.shape("line", 0, 0, 1.2, 0.01, "gold", { line: 0.5, turn: 90, x: -d.w / 2 + d.w * 0.122, w: d.h * 1.2 }),
            d.shape("label", 0.1, -0.36, 0.62, 0.32, CREAM),
            d.shape("label", 0.1, -0.36, 0.58, 0.29, mix(d.colors[0], "#000000", 0.2), { line: 0.4 }),
            d.text("title", 0.1, -0.4, 0.5, 0.17, mix(d.colors[0], "#000000", 0.3), { font: d.font("book"), size: 30, leading: 1.05 }),
            d.text("author", 0.1, -0.14, 0.48, 0.035, d.colors[2], caps(d.font("book"), 11, 12)),
            ...d.rest({ ink: CREAM, spineInk: "gold", title: { font: d.font("book") }, plate: CREAM, plateInk: mix(d.colors[0], "#000000", 0.4) }),
            d.shape("box", 0, 0, 1, 1, mix(d.colors[0], "#000000", 0.3), { panel: "spine" }),
        ],
    },
    {
        id: "cutouts",
        name: "Cut paper",
        ground: { art: "cutouts", seed: 14, grain: 0.35 },
        items: (d) => [
            d.text("title", 0, -0.68, 0.84, 0.22, d.colors[4], { font: d.font("sans"), bold: true, size: 46, leading: 1 }),
            d.text("author", 0, 0.88, 0.84, 0.05, d.colors[4], { font: d.font("sans"), size: 19 }),
            ...d.rest({ ink: d.colors[4], title: { font: d.font("sans"), bold: true } }),
        ],
    },
    {
        id: "cloth",
        name: "Cloth and gold",
        ground: { art: "cloth", seed: 2 },
        items: (d) => [
            d.shape("double", 0, 0, 0.84, 0.89, "gold", { line: 0.8 }),
            d.text("title", 0, -0.5, 0.66, 0.24, "gold", { font: d.font("book"), size: 38, leading: 1.05 }),
            d.shape("ornament:flourish", 0, 0.08, 0.46, 0.16, "gold"),
            d.text("author", 0, 0.68, 0.64, 0.045, "gold", caps(d.font("book"), 15, 14)),
            ...d.rest({ ink: "#eadcae", spineInk: "gold", title: { font: d.font("book") } }),
        ],
    },
    {
        id: "twenties",
        name: "The twenties",
        ground: { art: "deco", seed: 1, grain: 0.2 },
        items: (d) => [
            d.text("title", 0, -0.36, 0.7, 0.28, "gold", caps(d.font("deco"), 42, 10, { leading: 1.1 })),
            d.shape("line", 0, -0.05, 0.4, 0.01, "gold", { line: 0.4 }),
            d.text("author", 0, 0.03, 0.64, 0.04, d.colors[1], caps(d.font("deco"), 13, 20)),
            ...d.rest({ ink: d.colors[1], spineInk: "gold", title: caps(d.font("deco"), 14, 12), wide: 0.64 }),
        ],
    },
    {
        id: "tiles",
        name: "Tiles",
        ground: { art: "tiles", seed: 21, grain: 0.2 },
        items: (d) => [
            d.shape("box", 0, 0.5, 1.12, 0.56, d.colors[2]),
            d.text("title", 0, 0.38, 0.82, 0.25, d.colors[0], { font: d.font("sans"), bold: true, size: 44, align: "left", valign: "top", leading: 0.98 }),
            d.text("author", 0, 0.84, 0.82, 0.045, d.colors[3], { font: d.font("sans"), size: 16, align: "left" }),
            ...d.rest({ ink: d.colors[0], title: { font: d.font("sans"), bold: true }, plate: d.colors[2] }),
            d.shape("box", 0, 0, 1, 1, d.colors[2], { panel: "spine" }),
        ],
    },
    {
        id: "contours",
        name: "Contour lines",
        ground: { art: "contours", seed: 10, grain: 0.3 },
        items: (d) => [
            d.text("title", 0, -0.5, 0.82, 0.38, "#ffffff", { font: d.font("sans"), bold: true, size: 58, align: "left", valign: "top", leading: 0.95 }),
            d.text("subtitle", 0, 0.02, 0.82, 0.06, d.colors[2], { font: d.font("sans"), size: 15, align: "left", valign: "top" }),
            d.text("author", 0, 0.87, 0.82, 0.045, d.colors[2], { font: d.font("sans"), size: 18, align: "left" }),
            ...d.rest({ ink: "#ffffff", title: { font: d.font("sans"), bold: true }, plate: d.colors[0] }),
        ],
    },
    {
        id: "maze",
        name: "Maze",
        ground: { art: "maze", seed: 16, grain: 0.25 },
        items: (d) => [
            d.shape("box", 0, -0.6, 1.12, 0.46, d.colors[1]),
            d.text("title", 0, -0.62, 0.84, 0.3, d.colors[0], caps(d.font("heavy"), 60, 1, { fit: "fill", leading: 0.9 })),
            d.shape("box", 0, 0.88, 1.12, 0.14, d.colors[1]),
            d.text("author", 0, 0.87, 0.84, 0.05, d.colors[0], caps(d.font("condensed"), 20, 10)),
            ...d.rest({ ink: d.colors[0], title: caps(d.font("heavy"), 18, 4), plate: d.colors[1] }),
            d.shape("box", 0, 0, 1, 1, d.colors[1], { panel: "spine" }),
        ],
    },
    {
        id: "signal",
        name: "Signal",
        ground: { art: "pulse", seed: 8 },
        items: (d) => [
            d.text("title", 0, -0.72, 0.8, 0.14, d.colors[1], caps(d.font("sans"), 24, 22, { leading: 1.3 })),
            d.text("author", 0, 0.86, 0.8, 0.04, d.colors[1], caps(d.font("sans"), 13, 22)),
            ...d.rest({ ink: d.colors[1], title: caps(d.font("sans"), 13, 16), plate: d.colors[0] }),
            d.shape("box", 0, 0, 1, 1, d.colors[0], { panel: "spine" }),
        ],
    },
    {
        id: "ink",
        name: "Stroke of ink",
        ground: { art: "ink", seed: 5, grain: 0.25 },
        items: (d) => [
            d.text("author", 0, -0.87, 0.8, 0.04, d.colors[1], caps(d.font("book"), 13, 18)),
            d.text("title", 0, 0.68, 0.84, 0.2, d.colors[1], { font: d.font("book"), size: 42, leading: 1.02 }),
            ...d.rest({ ink: d.colors[1], title: { font: d.font("book") } }),
        ],
    },
    {
        id: "dusk",
        name: "Soft light",
        ground: { art: "dusk", seed: 11, grain: 0.6 },
        items: (d) => [
            d.text("title", 0, -0.08, 0.86, 0.5, "#ffffff", { font: d.font("elegant"), italic: true, size: 66, leading: 0.98 }),
            d.text("author", 0, 0.86, 0.8, 0.04, "#ffffff", caps(d.font("sans"), 13, 18)),
            ...d.rest({ ink: "#ffffff", title: { font: d.font("elegant"), italic: true }, author: caps(d.font("sans"), 11, 10), plate: d.colors[0], veil: 0.4, high: true }),
        ],
    },
    {
        id: "letters",
        name: "Only letters",
        ground: { art: "", colors: ["#d8442b", "#16130f", "#f6ead2"], grain: 0.35 },
        items: (d) => [
            d.text("title", 0, -0.22, 0.86, 0.66, d.colors[1], caps(d.font("heavy"), 90, 0, { fit: "fill", leading: 0.85, valign: "top" })),
            d.shape("box", 0, 0.7, 0.86, 0.008, d.colors[2]),
            d.text("author", 0, 0.83, 0.86, 0.06, d.colors[2], { font: d.font("sans"), bold: true, size: 22, align: "left" }),
            ...d.rest({ ink: d.colors[2], spineInk: d.colors[1], title: caps(d.font("heavy"), 20, 2) }),
        ],
    },
    {
        id: "collection",
        name: "Old collection",
        ground: { art: "", colors: ["#f5edda", "#a3271f", "#26211b"], grain: 0.35 },
        items: (d) => [
            d.shape("double", 0, 0, 0.88, 0.92, d.colors[2], { line: 0.55 }),
            d.text("author", 0, -0.72, 0.72, 0.05, d.colors[2], caps(d.font("book"), 17, 12)),
            d.text("title", 0, -0.36, 0.72, 0.24, d.colors[1], { font: d.font("book"), size: 44, leading: 1.04 }),
            d.text("label", 0, -0.04, 0.6, 0.035, d.colors[2], { font: d.font("book"), italic: true, size: 13 }),
            d.shape("ornament:diamond", 0, 0.62, 0.14, 0.05, d.colors[1]),
            ...d.rest({ ink: d.colors[2], spineInk: d.colors[1], title: { font: d.font("book") } }),
        ],
    },
    {
        id: "photo",
        name: "Your picture",
        ground: { art: "", colors: ["#1b2027", "#f4efe4"], grain: 0.2, picture: { asset: "", zoom: 1, dx: 0, dy: 0, tone: "", shade: 0.25 } },
        items: (d) => [
            d.text("title", 0, -0.58, 0.86, 0.3, "#ffffff", { font: d.font("sans"), bold: true, size: 50, leading: 1, shadow: 0.4 }),
            d.text("author", 0, 0.87, 0.84, 0.05, "#ffffff", { font: d.font("sans"), size: 20, shadow: 0.4 }),
            ...d.rest({ ink: "#ffffff", title: { font: d.font("sans"), bold: true } }),
        ],
    },
];
