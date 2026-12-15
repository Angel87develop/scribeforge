/// Draws a whole map as a picture, at any size.

import { t } from "../../../shared/i18n";
import { GroundRenderer } from "../engine/ground/renderer";
import type { Ground } from "../engine/ground/raster";
import { paintScene, type SceneInfo } from "../engine/scene/scene";
import { Sprites } from "../engine/sprites";
import type { WorldMap } from "./model";

/** The graphics card draws the ground by pieces: there is a limit to the size
 *  of each one. */
const TILE = 2048;
/** Sprites stop being drawn for each frame: they can take what they need. */
const NO_HURRY = Infinity;

let shared: { renderer: GroundRenderer; canvas: HTMLCanvasElement } | null = null;

/** One for all the pictures: starting the graphics card takes a while. */
function groundDrawer() {
    if (!shared || shared.renderer.lost) {
        const canvas = document.createElement("canvas");
        shared = { canvas, renderer: new GroundRenderer(canvas, true) };
    }
    return shared;
}

type Info = Omit<SceneInfo, "sprites">;

export function drawWholeMap(map: WorldMap, ground: Ground | null, info: Info, width: number): HTMLCanvasElement {
    const scale = width / map.width;
    const out = document.createElement("canvas");
    out.width = Math.round(width);
    out.height = Math.round(map.height * scale);
    const c = out.getContext("2d")!;
    if (ground && !map.backdrop?.alone) {
        const { canvas, renderer } = groundDrawer();
        renderer.forget();
        const { look } = map;
        for (let y = 0; y < out.height; y += TILE)
            for (let x = 0; x < out.width; x += TILE) {
                canvas.width = Math.min(TILE, out.width - x);
                canvas.height = Math.min(TILE, out.height - y);
                renderer.draw(ground, { x: x / scale, y: y / scale, scale }, { theme: info.theme, seed: look.seed, rough: look.rough, marks: look.marks, torn: look.torn });
                c.drawImage(canvas, x, y);
            }
    }
    const sprites = new Sprites();
    sprites.allow(NO_HURRY);
    paintScene(c, map, { x: 0, y: 0, scale, w: out.width, h: out.height }, { ...info, sprites });
    return out;
}

export function canvasToBlob(canvas: HTMLCanvasElement, type: "image/png" | "image/jpeg"): Promise<Blob> {
    return new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error(t("The picture is too big.")))), type, 0.93));
}
