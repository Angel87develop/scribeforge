/// From the sheet to the screen: how big it is seen and what part of it.

import type { Box, Point, Sheet } from "./sheet";

/** `k` is how many pixels of the screen a millimetre has; `x` and `y`, where
 *  the corner of the sheet is. */
export interface Camera {
    x: number;
    y: number;
    k: number;
}

export interface Size {
    w: number;
    h: number;
}

export const toScreen = ({ x, y, k }: Camera, [sx, sy]: Point): Point => [x + sx * k, y + sy * k];
export const fromScreen = ({ x, y, k }: Camera, [px, py]: Point): Point => [(px - x) / k, (py - y) / k];

const AROUND = 34;
/** What the bar takes at the bottom of the screen. */
const BAR = 46;
const LEAST = 0.6;
const MOST = 24;

/** A part of the sheet in the middle of the screen, over the bar. */
export function look(at: Box, { w, h }: Size): Camera {
    const high = h - BAR;
    const k = Math.max(0.2, Math.min((w - AROUND * 2) / at.w, (high - AROUND * 2) / at.h));
    return { k, x: (w - at.w * k) / 2 - at.x * k, y: (high - at.h * k) / 2 - at.y * k };
}

export function zoomAt(camera: Camera, by: number, [px, py]: Point): Camera {
    const k = Math.min(MOST, Math.max(LEAST, camera.k * by));
    const ratio = k / camera.k;
    return { k, x: px - (px - camera.x) * ratio, y: py - (py - camera.y) * ratio };
}

/** Some of the sheet is always on the screen. */
export function within(camera: Camera, sheet: Sheet, screen: Size): Camera {
    const keep = 80;
    const clamp = (v: number, size: number, room: number) => Math.min(room - keep, Math.max(keep - size, v));
    return { ...camera, x: clamp(camera.x, sheet.width * camera.k, screen.w), y: clamp(camera.y, sheet.height * camera.k, screen.h) };
}
