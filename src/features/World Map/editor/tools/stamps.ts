/// Puts drawings on the map: one by one, or many under a brush.

import type { P } from "../../engine/pen";
import { boxOf, drawThing } from "../../engine/scene/things";
import { Sprites, VARIANTS } from "../../engine/sprites";
import { stampOf } from "../../engine/stamps";
import * as edit from "../../lib/edit";
import type { Thing } from "../../lib/model";
import type { MapEditor } from "../MapEditor";
import type { Tool, Touch } from "../tool";
import { ring } from "./marks";

const ghosts = new Sprites();
const any = (list: readonly string[]) => list[Math.floor(Math.random() * list.length)];

export class StampTool implements Tool {
    cursor = "none";
    private at: P | null = null;
    /** The one that will be put next, seen under the pointer. */
    private next: Thing;
    private chosen: readonly string[];
    private placed: Thing | null = null;
    private last: P | null = null;

    constructor(private readonly editor: MapEditor) {
        this.chosen = this.set.chosen;
        this.next = this.make(0, 0);
    }

    private get set() {
        return this.editor.settings.stamps;
    }

    private make(x: number, y: number, stamp = any(this.set.chosen) ?? "mountain"): Thing {
        const { scale, vary, flip, turn, color } = this.set;
        const about = 1 + (Math.random() * 2 - 1) * vary * 0.55;
        return {
            id: crypto.randomUUID(),
            stamp,
            variant: Math.floor(Math.random() * VARIANTS),
            x: Math.round(x),
            y: Math.round(y),
            size: Math.round((stampOf(stamp)?.size ?? 160) * scale * about),
            turn,
            flip: flip && !stampOf(stamp)?.still && Math.random() < 0.5,
            color,
            opacity: 1,
        };
    }
    /** Another one, from what is chosen now. */
    private renew() {
        this.chosen = this.set.chosen;
        this.next = this.make(0, 0);
    }
    private fresh(): Thing {
        if (this.chosen !== this.set.chosen) this.renew();
        const { scale, turn, color } = this.set;
        const { next } = this;
        // The sliders are seen at once on the one under the pointer.
        if (this.seen !== `${scale}|${turn}|${color}`) {
            this.seen = `${scale}|${turn}|${color}`;
            this.next = { ...this.make(0, 0, next.stamp), variant: next.variant, flip: next.flip };
        }
        return this.next;
    }
    private seen = "";

    down({ x, y }: Touch) {
        const { editor } = this;
        editor.hold();
        if (this.set.way === "many") {
            this.last = [x, y];
            this.sow(x, y);
        } else {
            this.placed = { ...this.fresh(), x: Math.round(x), y: Math.round(y) };
            editor.live(edit.add(editor.map, { things: [this.placed] }));
        }
    }
    move({ x, y }: Touch) {
        this.at = [x, y];
        const { editor, placed, last } = this;
        if (placed) editor.live({ ...editor.map, things: editor.map.things.map((t) => (t.id === placed.id ? { ...t, x: Math.round(x), y: Math.round(y) } : t)) });
        else if (last && Math.hypot(x - last[0], y - last[1]) > this.set.spread * 0.12) {
            this.last = [x, y];
            this.sow(x, y);
        }
        editor.redrawOver();
    }
    up() {
        this.editor.drop();
        this.placed = this.last = null;
        this.renew();
        this.editor.redrawOver();
    }
    hover(at: Touch | null) {
        this.at = at && [at.x, at.y];
        this.editor.redrawOver();
        return this.set.way === "many" ? "crosshair" : "none";
    }
    /** Tab shows another shape. */
    key(e: KeyboardEvent) {
        if (e.key !== "Tab") return false;
        this.renew();
        this.editor.redrawOver();
        return true;
    }

    private fits(thing: Thing): boolean {
        const { map, ground } = this.editor;
        const stamp = stampOf(thing.stamp);
        if (thing.x < 0 || thing.y < 0 || thing.x > map.width || thing.y > map.height) return false;
        if (!this.set.careful || map.backdrop?.alone || !stamp || stamp.group === "signs") return true;
        return ground.isLand(thing.x, thing.y) !== !!stamp.wet;
    }

    private sow(x: number, y: number) {
        const { editor, set } = this;
        const radius = set.spread / 2;
        const { pictures } = editor;
        const usual = set.chosen.reduce((sum, id) => sum + (stampOf(id)?.size ?? 160), 0) / Math.max(1, set.chosen.length);
        const gap = usual * set.scale * (1.15 - set.density * 0.85);
        // Only the ones near enough to be in the way.
        const around = editor.map.things.filter((t) => Math.abs(t.x - x) < radius + gap * 2 && Math.abs(t.y - y) < radius + gap * 2);
        const made: Thing[] = [];
        const tries = Math.min(70, Math.ceil(((radius * radius * 3.2) / (gap * gap)) * 2) + 3);
        for (let i = 0; i < tries; i++) {
            const a = Math.random() * Math.PI * 2;
            const d = Math.sqrt(Math.random()) * radius;
            const thing = this.make(x + Math.cos(a) * d, y + Math.sin(a) * d);
            if (!this.fits(thing)) continue;
            const { h, w } = boxOf(thing, pictures);
            const flat = Math.max(1, w / h);
            const free = (t: Thing) => Math.hypot(t.x - thing.x, (t.y - thing.y) * Math.min(2, flat * 1.3)) > (gap * (t.size + thing.size)) / (2 * usual * set.scale);
            if (around.every(free) && made.every(free)) made.push(thing);
        }
        if (made.length) editor.live(edit.add(editor.map, { things: made }));
    }

    paint(c: CanvasRenderingContext2D, px: number) {
        const { at, editor } = this;
        if (!at) return;
        if (this.set.way === "many") return ring(c, at, this.set.spread / 2, px);
        if (this.placed) return;
        const thing = { ...this.fresh(), x: at[0], y: at[1] };
        c.save();
        c.globalAlpha = this.fits(thing) ? 0.82 : 0.4;
        drawThing(c, thing, editor.theme, ghosts, editor.pictures, px / (window.devicePixelRatio || 1));
        c.restore();
    }
}
