/// Names of what a map is made of. English; translated when shown.

import type { Layer } from "../engine/scene/scene";
import type { LineKind, MapLook } from "./model";

export const LINE_KINDS: { id: LineKind; name: string }[] = [
    { id: "river", name: "River" },
    { id: "road", name: "Main road" },
    { id: "trail", name: "Trail" },
    { id: "wall", name: "Wall" },
    { id: "border", name: "Border" },
    { id: "rail", name: "Railway" },
    { id: "sea", name: "Sea route" },
    { id: "region", name: "Realm" },
];
export const lineName = (kind: LineKind) => LINE_KINDS.find((k) => k.id === kind)!.name;

export const LAYER_NAMES: Record<Layer, string> = {
    regions: "Realms",
    lines: "Rivers and roads",
    things: "Stamps",
    pins: "Places",
    labels: "Names",
    journeys: "Journeys",
};

export const FRAMES: { id: MapLook["frame"]; name: string }[] = [
    { id: "none", name: "None" },
    { id: "line", name: "Double line" },
    { id: "bars", name: "Bars" },
    { id: "corners", name: "Corners" },
];
export const GRIDS: { id: MapLook["grid"]; name: string }[] = [
    { id: "none", name: "None" },
    { id: "square", name: "Squares" },
    { id: "hex", name: "Hexagons" },
];
export const MARKS: { id: MapLook["marks"]; name: string }[] = [
    { id: "auto", name: "The one of the style" },
    { id: "ripples", name: "Waves" },
    { id: "strokes", name: "Strokes" },
    { id: "steps", name: "Depths" },
    { id: "none", name: "None" },
];
export const SCALE_BARS: { id: MapLook["scaleBar"]; name: string }[] = [
    { id: "none", name: "None" },
    { id: "bl", name: "Bottom left" },
    { id: "br", name: "Bottom right" },
    { id: "tl", name: "Top left" },
    { id: "tr", name: "Top right" },
];

/** Faces for the names; the empty one is the one of the style. */
export const FONTS = ["", "Georgia", "Garamond", "Palatino Linotype", "Constantia", "Gabriola", "Segoe Print", "Segoe Script", "Ink Free", "Monotype Corsiva", "Bahnschrift", "Segoe UI", "Courier New"];
