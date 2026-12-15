/// What stands on the map: where it is, how big, and how it is drawn.

import type { Thing } from "../../lib/model";
import type { Sprites } from "../sprites";
import { stampOf } from "../stamps";
import type { Theme } from "../themes";

/** Pictures of the user, by their asset. */
export type Pictures = ReadonlyMap<string, ImageBitmap>;

const OWN = "own:";
export const ownStamp = (asset: string) => OWN + asset;
export const ownAsset = (stamp: string): string | null => (stamp.startsWith(OWN) ? stamp.slice(OWN.length) : null);

export interface Box {
    /** The middle, which is what it turns around. */
    cx: number;
    cy: number;
    w: number;
    h: number;
    turn: number;
}

type Placed = Pick<Thing, "stamp" | "x" | "y" | "size" | "turn" | "flip">;

/** Map units for each unit of the drawing. */
const unitOf = (thing: Placed, width: number) => thing.size / width;

export function boxOf(thing: Placed, pictures: Pictures): Box {
    const stamp = stampOf(thing.stamp);
    if (stamp) {
        const [l, t, r, b] = stamp.box;
        const u = unitOf(thing, r - l);
        return { cx: thing.x + ((l + r) / 2) * u * (thing.flip ? -1 : 1), cy: thing.y + ((t + b) / 2) * u, w: thing.size, h: (b - t) * u, turn: thing.turn };
    }
    const picture = pictures.get(ownAsset(thing.stamp) ?? "");
    const h = picture ? (thing.size * picture.height) / picture.width : thing.size;
    return { cx: thing.x, cy: thing.y - h / 2, w: thing.size, h, turn: thing.turn };
}

export function drawThing(c: CanvasRenderingContext2D, thing: Omit<Thing, "id">, theme: Theme, sprites: Sprites, pictures: Pictures, pixel: number) {
    const stamp = stampOf(thing.stamp);
    const alpha = c.globalAlpha;
    if (thing.opacity < 1) c.globalAlpha = alpha * thing.opacity;
    if (stamp) {
        const [l, t, r, b] = stamp.box;
        const u = unitOf(thing, r - l);
        const sprite = sprites.get(thing.stamp, thing.variant, theme, u / pixel, thing.color);
        if (sprite) {
            const k = u / sprite.px;
            const { image, ox, oy } = sprite;
            if (!thing.turn && !thing.flip) c.drawImage(image, thing.x - ox * k, thing.y - oy * k, image.width * k, image.height * k);
            else {
                const mx = ((l + r) / 2) * u;
                const my = ((t + b) / 2) * u;
                c.save();
                c.translate(thing.x + (thing.flip ? -mx : mx), thing.y + my);
                c.rotate((thing.turn * Math.PI) / 180);
                if (thing.flip) c.scale(-1, 1);
                c.drawImage(image, -mx - ox * k, -my - oy * k, image.width * k, image.height * k);
                c.restore();
            }
        }
    } else {
        const picture = pictures.get(ownAsset(thing.stamp) ?? "");
        if (picture) {
            const { cx, cy, w, h } = boxOf(thing, pictures);
            c.save();
            c.translate(cx, cy);
            c.rotate((thing.turn * Math.PI) / 180);
            if (thing.flip) c.scale(-1, 1);
            c.imageSmoothingQuality = "high";
            c.drawImage(picture, -w / 2, -h / 2, w, h);
            c.restore();
        }
    }
    c.globalAlpha = alpha;
}

const orders = new WeakMap<readonly Thing[], Thing[]>();

/** What lies on the ground first, and then from the far side to the near one. */
export function inOrder(things: readonly Thing[]): Thing[] {
    let sorted = orders.get(things);
    if (!sorted) {
        const lying = (thing: Thing) => (stampOf(thing.stamp)?.lying ? 0 : 1);
        sorted = things
            .map((thing, i) => ({ thing, i, k: lying(thing) }))
            .sort((a, b) => a.k - b.k || a.thing.y - b.thing.y || a.i - b.i)
            .map(({ thing }) => thing);
        orders.set(things, sorted);
    }
    return sorted;
}

/** True when a point falls inside a box that may be turned. */
export function inside({ cx, cy, w, h, turn }: Box, x: number, y: number, margin = 0): boolean {
    const a = (-turn * Math.PI) / 180;
    const dx = x - cx;
    const dy = y - cy;
    const px = dx * Math.cos(a) - dy * Math.sin(a);
    const py = dx * Math.sin(a) + dy * Math.cos(a);
    return Math.abs(px) <= w / 2 + margin && Math.abs(py) <= h / 2 + margin;
}
