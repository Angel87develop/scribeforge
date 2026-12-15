/// Distances in the world of the story.

import type { TravelMode, WorldMap } from "./model";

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
    mi: 1.609,
    mile: 1.609,
    miles: 1.609,
    milla: 1.609,
    millas: 1.609,
    nm: 1.852,
    league: 4.828,
    leagues: 4.828,
    legua: 5.572,
    leguas: 5.572,
};

const inKm = (unit: string) => UNITS[unit.trim().toLocaleLowerCase()];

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
