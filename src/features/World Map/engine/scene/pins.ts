/// The places of the book on the map: their mark and their name.

import type { Pin } from "../../lib/model";
import type { Sprites } from "../sprites";
import { stampOf } from "../stamps";
import type { Theme } from "../themes";
import { boxOf, drawThing, type Box, type Pictures } from "./things";
import { plainText, widthOf, type Lettering } from "./text";

/** What the map needs to know of the sheet of a place. */
export interface PlaceInfo {
    title: string;
    /** The type written in its sheet, or empty. */
    type: string;
    color: string;
}

/** The drawing that each type of place starts with. The ones without one are
 *  wide things, and only their name is written. */
const BY_TYPE: Record<string, string> = {
    city: "city",
    village: "village",
    castle: "castle",
    building: "house",
    cave: "cave",
    ruins: "ruins",
    temple: "temple",
};
const WIDE = new Set(["region", "forest", "mountain", "water", "island", "world"]);

/** `none` writes only the name. */
export const NO_MARK = "none";

export function markOf(pin: Pin, place: PlaceInfo | undefined): string | null {
    if (pin.stamp === NO_MARK) return null;
    if (pin.stamp) return stampOf(pin.stamp) ? pin.stamp : "dot";
    const type = place?.type ?? "";
    return BY_TYPE[type] ?? (WIDE.has(type) ? null : "dot");
}

const thingOf = (pin: Pin, stamp: string) => ({
    stamp,
    variant: [...pin.place].reduce((sum, letter) => sum + letter.charCodeAt(0), 0),
    x: pin.x,
    y: pin.y,
    size: (stampOf(stamp)?.size ?? 40) * pin.size,
    turn: 0,
    flip: false,
    color: null,
    opacity: 1,
});

function lettering(pin: Pin, place: PlaceInfo | undefined, theme: Theme, mark: string | null): Lettering {
    const type = place?.type ?? "";
    const wide = !mark && type !== "";
    const size = (wide ? 66 : 44) * pin.size;
    return {
        size,
        font: theme.font,
        color: type === "water" && theme.kind !== "ink" ? (theme.kind === "night" ? theme.river : "#1f4a5f") : theme.ink,
        halo: theme.halo,
        bold: !wide,
        italic: type === "water" || type === "forest" || type === "mountain",
        spacing: wide && (type === "region" || type === "world") ? size * 0.22 : 0,
    };
}

/** Where the name goes: under the mark, or on the very point without one. */
const nameAt = (pin: Pin, mark: Box | null, size: number) => (mark ? pin.y + (mark.cy + mark.h / 2 - pin.y) + size * 0.86 : pin.y + size * 0.34);

export function drawPin(c: CanvasRenderingContext2D, pin: Pin, place: PlaceInfo | undefined, theme: Theme, sprites: Sprites, pictures: Pictures, pixel: number, names: boolean) {
    const stamp = markOf(pin, place);
    const thing = stamp ? thingOf(pin, stamp) : null;
    if (thing) drawThing(c, thing, theme, sprites, pictures, pixel);
    if (!place || !((names && pin.label) || !thing)) return;
    const style = lettering(pin, place, theme, stamp);
    const caps = !stamp && (place.type === "region" || place.type === "world");
    plainText(c, caps ? place.title.toLocaleUpperCase() : place.title, pin.x, nameAt(pin, thing && boxOf(thing, pictures), style.size), style);
}

/** The part that answers to the mouse. */
export function pinBoxes(c: CanvasRenderingContext2D, pin: Pin, place: PlaceInfo | undefined, theme: Theme, pictures: Pictures): Box[] {
    const stamp = markOf(pin, place);
    const mark = stamp ? boxOf(thingOf(pin, stamp), pictures) : null;
    const boxes = mark ? [mark] : [];
    if (place && (pin.label || !mark)) {
        const style = lettering(pin, place, theme, stamp);
        const y = nameAt(pin, mark, style.size);
        boxes.push({ cx: pin.x, cy: y - style.size * 0.34, w: widthOf(c, place.title, style) * (stamp ? 1 : 1.25), h: style.size * 1.1, turn: 0 });
    }
    return boxes;
}
