/// The drawings of the stamps, made once for each size and kept. A map can
/// have thousands of trees, and each one is only a copy of one of these.

import { Pen, type Stuff } from "./pen";
import { hash, rng } from "./random";
import { stampOf, type Stamp } from "./stamps";
import type { Theme } from "./themes";

/** Shapes that each drawing has. */
export const VARIANTS = 12;
/** Pixels that can be kept at once: some 200 MB. */
const ROOM = 50_000_000;

export interface Sprite {
    image: ImageBitmap;
    /** Pixels for each unit of the drawing. */
    px: number;
    /** Where the foot of the drawing is, in pixels of the image. */
    ox: number;
    oy: number;
}

const sets = new Map<string, ReadonlySet<Stuff>>();
const paints = (stamp: Stamp) => {
    if (!sets.has(stamp.id)) sets.set(stamp.id, new Set(stamp.main));
    return sets.get(stamp.id)!;
};

/** Sizes go up by half an octave. */
const stepOf = (px: number) => Math.ceil(Math.log2(Math.max(px, 0.02)) * 2);

export class Sprites {
    private readonly made = new Map<string, Sprite>();
    private used = 0;
    /** True when a drawing had to wait for the next frame. */
    waiting = false;
    private until = Infinity;

    /** Gives the milliseconds that can be spent drawing new ones; what does
     *  not fit is shown with another size until its turn comes. */
    allow(ms: number) {
        this.until = performance.now() + ms;
        this.waiting = false;
    }

    get(id: string, variant: number, theme: Theme, px: number, color: string | null): Sprite | null {
        const stamp = stampOf(id);
        if (!stamp) return null;
        const step = Math.min(stepOf(px), 7);
        const name = `${theme.id}|${id}|${variant % VARIANTS}|${color ?? ""}|`;
        const ready = this.take(name + step);
        if (ready) return ready;
        if (performance.now() > this.until) {
            this.waiting = true;
            for (const other of [1, -1, 2, -2, 3, -3, 4, -4]) {
                const near = this.take(name + (step + other));
                if (near) return near;
            }
            return null;
        }
        return this.draw(stamp, variant % VARIANTS, theme, 2 ** (step / 2), color, name + step);
    }

    private take(key: string): Sprite | undefined {
        const sprite = this.made.get(key);
        // The last one used goes to the end: the first ones are forgotten.
        if (sprite) this.made.delete(key), this.made.set(key, sprite);
        return sprite;
    }

    private draw(stamp: Stamp, variant: number, theme: Theme, px: number, color: string | null, key: string): Sprite {
        const [l, t, r, b] = stamp.box;
        const w = Math.max(1, Math.ceil((r - l) * px) + 2);
        const h = Math.max(1, Math.ceil((b - t) * px) + 2);
        const canvas = new OffscreenCanvas(w, h);
        const c = canvas.getContext("2d")!;
        const ox = 1 - l * px;
        const oy = 1 - t * px;
        c.translate(ox, oy);
        c.scale(px, px);
        const own = color ? { color, on: paints(stamp) } : null;
        stamp.draw(new Pen(c as unknown as CanvasRenderingContext2D, theme.look, rng(hash(stamp.id) + variant * 7919), px, own));
        const sprite = { image: canvas.transferToImageBitmap(), px, ox, oy };
        this.made.set(key, sprite);
        this.used += w * h;
        for (const [old, gone] of this.made) {
            if (this.used <= ROOM) break;
            this.used -= gone.image.width * gone.image.height;
            gone.image.close();
            this.made.delete(old);
        }
        return sprite;
    }
}
