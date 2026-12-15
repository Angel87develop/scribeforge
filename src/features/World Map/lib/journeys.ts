/// Changes of the journeys of a map.

import type { Journey, Stop, WorldMap } from "./model";

export const JOURNEY_COLORS = ["#c8452e", "#2f6fa8", "#4f8a3a", "#8a4fa0", "#c98a1c", "#238a80", "#b5447c", "#5c5a55"];

export const newJourney = (map: WorldMap, name: string): Journey => ({
    id: crypto.randomUUID(),
    name,
    color: JOURNEY_COLORS.find((color) => !map.journeys.some((j) => j.color === color)) ?? JOURNEY_COLORS[map.journeys.length % JOURNEY_COLORS.length],
    who: [],
    stops: [],
});

export const newStop = (x: number, y: number, place: string | null, by: string): Stop => ({ id: crypto.randomUUID(), place, x: Math.round(x), y: Math.round(y), event: null, wait: 0, by, way: [] });

export const patchJourney = (map: WorldMap, id: string, patch: Partial<Journey> | ((j: Journey) => Partial<Journey>)): WorldMap => ({
    ...map,
    journeys: map.journeys.map((j) => (j.id === id ? { ...j, ...(typeof patch === "function" ? patch(j) : patch) } : j)),
});

export const patchStop = (map: WorldMap, journey: string, id: string, patch: Partial<Stop>): WorldMap =>
    patchJourney(map, journey, (j) => ({ stops: j.stops.map((s) => (s.id === id ? { ...s, ...patch } : s)) }));

/** The leg that went through it becomes one again. */
export const removeStop = (map: WorldMap, journey: string, id: string): WorldMap =>
    patchJourney(map, journey, (j) => {
        const at = j.stops.findIndex((s) => s.id === id);
        return { stops: j.stops.filter((s) => s.id !== id).map((s, i) => (i === at ? { ...s, way: [] } : s)) };
    });

export function moveStop(map: WorldMap, journey: string, from: number, to: number): WorldMap {
    return patchJourney(map, journey, (j) => {
        if (to < 0 || to >= j.stops.length) return {};
        const stops = [...j.stops];
        const [stop] = stops.splice(from, 1);
        stops.splice(to, 0, stop);
        // Every leg that changed an end goes straight until its way is found.
        return { stops: stops.map((s, i) => (s === j.stops[i] && stops[i - 1] === j.stops[i - 1] ? s : { ...s, way: [] })) };
    });
}

export const removeJourney = (map: WorldMap, id: string): WorldMap => ({ ...map, journeys: map.journeys.filter((j) => j.id !== id) });
