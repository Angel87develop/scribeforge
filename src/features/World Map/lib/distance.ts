/// Distances in the world of the story.

import { t } from "../../../shared/i18n";
import type { MapLook, TravelMode, WorldMap } from "./model";

/** In kilometres. Any other unit is the same for the map and for the ways of
 *  travelling. */
const UNITS: Record<string, number> = {
    km: 1,
    kilometre: 1,
    kilometres: 1,
    kilometer: 1,
    kilometers: 1,
    "kilómetro": 1,
    "kilómetros": 1,
    kilometros: 1,
    m: 0.001,
    metres: 0.001,
    meters: 0.001,
    metros: 0.001,
    mi: 1.609344,
    mile: 1.609344,
    miles: 1.609344,
    milla: 1.609344,
    millas: 1.609344,
    ft: 0.0003048,
    foot: 0.0003048,
    feet: 0.0003048,
    pie: 0.0003048,
    pies: 0.0003048,
    nm: 1.852,
    league: 4.828,
    leagues: 4.828,
    legua: 5.572,
    leguas: 5.572,
};

const inKm = (unit: string): number | undefined => UNITS[unit.trim().toLocaleLowerCase()];

// ---- Metric and imperial -----------------------------------------------------

export type System = "metric" | "imperial";

/** What can be chosen in each, from the biggest. */
export const SYSTEM_UNITS: Record<System, readonly string[]> = { metric: ["km", "m"], imperial: ["mi", "ft"] };

/** The unit as the lists write it, or null when it is none of them. */
export function plainUnit(unit: string): string | null {
    const k = inKm(unit);
    return k === undefined ? null : (Object.values(SYSTEM_UNITS).flat().find((u) => UNITS[u] === k) ?? null);
}

export function systemOf(unit: string): System | null {
    const plain = plainUnit(unit);
    return plain === null ? null : SYSTEM_UNITS.metric.includes(plain) ? "metric" : "imperial";
}

/** The unit of a system that takes the place of another. */
export function unitIn(system: System, unit: string): string {
    const plain = plainUnit(unit);
    const from = plain && systemOf(plain);
    const units = SYSTEM_UNITS[system];
    if (!from) return units[0];
    return from === system ? plain : units[SYSTEM_UNITS[from].indexOf(plain)];
}

/** No more digits than anyone writes. */
export const tidy = (value: number) => Number(value.toPrecision(6));

/** A length in another unit; null when one of them is not known. */
export function convert(value: number, from: string, to: string): number | null {
    const [a, b] = [inKm(from), inKm(to)];
    return a && b ? tidy((value * a) / b) : null;
}

/** The same map measured in another unit: nothing moves on it. */
export function measuredIn(map: WorldMap, unit: string): Pick<WorldMap, "across" | "unit" | "look"> {
    const across = convert(map.across, map.unit, unit);
    if (across === null) return { unit, across: map.across, look: map.look };
    return { unit, across, look: { ...map.look, gridLength: convert(map.look.gridLength, map.unit, unit)! } };
}

// ---- Lengths on the map ------------------------------------------------------

/** A length of the map in the unit of its scale. */
export const toWorld = (map: Pick<WorldMap, "across" | "width">, length: number) => (length / map.width) * map.across;

/** What a way of travelling does in a day, in the unit of the map. */
export function perDay(mode: TravelMode, map: Pick<WorldMap, "unit">): number {
    const from = inKm(mode.unit);
    const to = inKm(map.unit);
    return from && to ? (mode.perDay * from) / to : mode.perDay;
}

export function shortNumber(value: number, language: string): string {
    const digits = value >= 100 ? 0 : value >= 10 ? 1 : 2;
    return value.toLocaleString(language, { maximumFractionDigits: digits });
}

export const shortDistance = (map: Pick<WorldMap, "across" | "width" | "unit">, length: number, language: string) => `${shortNumber(toWorld(map, length), language)} ${map.unit}`.trim();

// ---- The grid ----------------------------------------------------------------

type Gridded = Pick<WorldMap, "across" | "width" | "unit" | "look">;

/** Between two flat sides of a cell, in map units: the length in the world
 *  when the map has a scale. */
export function cellPixels(map: Gridded): number {
    const { gridLength, gridSize } = map.look;
    return map.across > 0 && gridLength > 0 ? (gridLength * map.width) / map.across : gridSize;
}

/** How long a cell is in the world, in the unit of the map; 0 without a
 *  scale. */
export const cellLength = (map: Gridded): number => (map.across > 0 ? (map.look.gridLength > 0 ? map.look.gridLength : toWorld(map, map.look.gridSize)) : 0);

/** 1, 2 or 5 followed by zeros: the biggest one that fits. */
export function roundLength(most: number): number {
    const power = 10 ** Math.floor(Math.log10(Math.max(most, 1e-9)));
    const k = most / power;
    return tidy((k >= 5 ? 5 : k >= 2 ? 2 : 1) * power);
}

/** The look with a cell of this length, and the size for older versions. */
export function withCell(map: Gridded, gridLength: number): MapLook {
    const look = { ...map.look, gridLength };
    return { ...look, gridSize: Math.min(12_000, cellPixels({ ...map, look })) };
}

/** A new width for the map: the cells keep their length in the world. */
export function withWidth(map: Gridded, across: number): Pick<WorldMap, "across" | "look"> {
    // A map that had no scale keeps the cells that were drawn.
    const gridLength = map.look.gridLength > 0 || map.across > 0 ? map.look.gridLength : across > 0 ? tidy((map.look.gridSize / map.width) * across) : 0;
    const next = { ...map, across };
    return { across, look: withCell(next, gridLength) };
}

const cellNumber = (n: number, language: string) => n.toLocaleString(language, { maximumFractionDigits: n < 10 ? 1 : 0 });

/** “4 hex” or “4 squares”. */
export function cellCount(grid: MapLook["grid"], n: number, language: string): string {
    const shown = cellNumber(n, language);
    if (grid === "hex") return t("{n} hex", { n: shown });
    return shown === cellNumber(1, language) ? t("1 square") : t("{n} squares", { n: shown });
}

/** How many cells a length of the map crosses; null without a grid. */
export function cellsIn(map: Gridded, length: number): number | null {
    const px = cellPixels(map);
    return map.look.grid === "none" || !(px > 0) ? null : length / px;
}

/** The distance, and the cells when there is a grid. */
export function measure(map: Gridded, length: number, language: string): string {
    const distance = shortDistance(map, length, language);
    const cells = cellsIn(map, length);
    return cells === null ? distance : `${distance} · ${cellCount(map.look.grid, cells, language)}`;
}
