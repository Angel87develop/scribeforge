/// Draws the whole map over the ground. The same steps serve for the screen
/// and for the picture that is saved.

import type { WorldMap } from "../../lib/model";
import type { Sprites } from "../sprites";
import type { Theme } from "../themes";
import { drawFrame, drawGrid, drawScaleBar } from "./decor";
import { drawJourney, drawTravellers, type Traveller } from "./journeys";
import { drawLine, drawRegion, wayOf } from "./lines";
import { drawPin, type PlaceInfo } from "./pins";
import { drawLabel, plainText, textAlong } from "./text";
import { boxOf, drawThing, inOrder, type Pictures } from "./things";

/** Parts that can be hidden. */
export const LAYERS = ["regions", "lines", "things", "pins", "labels", "journeys"] as const;
export type Layer = (typeof LAYERS)[number];

export interface View {
    /** The map point at the top left. */
    x: number;
    y: number;
    /** Pixels for each map unit. */
    scale: number;
    /** In pixels. */
    w: number;
    h: number;
}

export interface SceneInfo {
    theme: Theme;
    sprites: Sprites;
    pictures: Pictures;
    places: ReadonlyMap<string, PlaceInfo>;
    language: string;
    /** The journey that is being looked at: the rest fade. */
    journey?: string | null;
    travellers?: readonly Traveller[];
}

export function paintScene(c: CanvasRenderingContext2D, map: WorldMap, view: View, info: SceneInfo) {
    const { theme, sprites, pictures } = info;
    const pixel = 1 / view.scale;
    const hidden = new Set(map.hidden);
    const right = view.x + view.w * pixel;
    const low = view.y + view.h * pixel;
    const u = Math.min(map.width, map.height) / 220;
    c.save();
    c.scale(view.scale, view.scale);
    c.translate(-view.x, -view.y);
    c.beginPath();
    c.rect(0, 0, map.width, map.height);
    c.clip();

    const back = map.backdrop && pictures.get(map.backdrop.asset);
    if (back && map.backdrop) {
        c.globalAlpha = map.backdrop.alone ? 1 : map.backdrop.opacity;
        c.imageSmoothingQuality = "high";
        c.drawImage(back, 0, 0, map.width, map.height);
        c.globalAlpha = 1;
    }
    if (!hidden.has("regions")) for (const line of map.lines) if (line.kind === "region") drawRegion(c, line, theme);
    drawGrid(c, map, theme, pixel, { left: view.x, top: view.y, right, bottom: low });
    if (!hidden.has("lines")) {
        // Water under the roads, and the roads under the walls.
        const depth = { river: 0, sea: 1, trail: 2, road: 3, rail: 4, border: 5, wall: 6, region: 7 };
        const lines = map.lines.filter((line) => line.kind !== "region").sort((a, b) => depth[a.kind] - depth[b.kind]);
        for (const line of lines) drawLine(c, line, theme);
    }
    if (!hidden.has("things")) {
        for (const thing of inOrder(map.things)) {
            const { cx, cy, w, h } = boxOf(thing, pictures);
            const reach = thing.turn ? Math.hypot(w, h) / 2 : 0;
            if (cx + Math.max(reach, w / 2) < view.x || cx - Math.max(reach, w / 2) > right || cy + Math.max(reach, h / 2) < view.y || cy - Math.max(reach, h / 2) > low) continue;
            drawThing(c, thing, theme, sprites, pictures, pixel);
        }
    }
    const names = !hidden.has("labels");
    if (!hidden.has("pins")) for (const pin of [...map.pins].sort((a, b) => a.y - b.y)) drawPin(c, pin, info.places.get(pin.place), theme, sprites, pictures, pixel, names);
    if (names) {
        for (const line of map.lines) {
            if (!line.name || hidden.has(line.kind === "region" ? "regions" : "lines")) continue;
            if (line.kind === "region") {
                const [x, y] = middleOf(line.points);
                plainText(c, line.name.toLocaleUpperCase(), x, y, { size: u * 5, font: theme.font, color: theme.ink, halo: theme.halo, bold: true, spacing: u * 1.5 });
            } else {
                const size = Math.max(u * 1.6, Math.min(u * 2.6, line.width * 2.4));
                textAlong(c, line.name, wayOf(line), { size, font: theme.font, color: line.kind === "river" ? (theme.kind === "ink" ? theme.ink : theme.kind === "night" ? theme.river : theme.riverEdge) : theme.ink, halo: theme.halo, italic: line.kind === "river", spacing: size * 0.08 }, line.width * 0.7 + size * 0.25);
            }
        }
        for (const label of map.labels) drawLabel(c, label, theme);
    }
    if (!hidden.has("journeys")) for (const journey of map.journeys) drawJourney(c, journey, theme, u, !!info.journey && info.journey !== journey.id);
    if (info.travellers?.length) drawTravellers(c, info.travellers, theme, u, pixel);
    drawFrame(c, map, theme);
    drawScaleBar(c, map, theme, info.language);
    c.restore();
}

/** The centre of a closed shape. */
export function middleOf(points: readonly (readonly [number, number])[]): [number, number] {
    let area = 0;
    let x = 0;
    let y = 0;
    points.forEach(([ax, ay], i) => {
        const [bx, by] = points[(i + 1) % points.length];
        const k = ax * by - bx * ay;
        area += k;
        x += (ax + bx) * k;
        y += (ay + by) * k;
    });
    if (Math.abs(area) < 1) return [points[0]?.[0] ?? 0, points[0]?.[1] ?? 0];
    return [x / (3 * area), y / (3 * area)];
}
