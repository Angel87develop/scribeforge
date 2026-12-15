/// Puts the places of the book on the map.

import * as edit from "../../lib/edit";
import { drawPin } from "../../engine/scene/pins";
import type { P } from "../../engine/pen";
import { Sprites } from "../../engine/sprites";
import { hit } from "../hit";
import type { MapEditor } from "../MapEditor";
import type { Tool, Touch } from "../tool";
import { Dragging, idOf } from "./dragging";
import { frameOnly } from "./select";

const ghosts = new Sprites();

export class PlacesTool implements Tool {
    cursor = "default";
    private readonly dragging: Dragging;
    private at: P | null = null;

    constructor(private readonly editor: MapEditor) {
        this.dragging = new Dragging(editor);
    }

    private pinAt({ x, y }: Touch) {
        const found = hit(this.editor.sight, x, y, 6 * this.editor.pixel);
        return found?.type === "pin" ? found : null;
    }

    down(at: Touch) {
        const { editor } = this;
        const { placing } = editor;
        if (placing) {
            editor.change((map) => edit.putPin(map, placing, at.x, at.y));
            editor.placing = null;
            editor.select(new Set([placing]));
            return;
        }
        const found = this.pinAt(at);
        editor.select(found ? new Set([idOf(found)]) : edit.NOTHING);
        if (found) this.dragging.start(at);
    }
    move(at: Touch) {
        this.dragging.move(at);
    }
    up() {
        this.dragging.end();
    }
    double(at: Touch) {
        const found = this.pinAt(at);
        if (found) this.editor.onOpenPlace(idOf(found));
    }
    hover(at: Touch | null) {
        this.at = at && [at.x, at.y];
        if (this.editor.placing) this.editor.redrawOver();
        return this.editor.placing ? "crosshair" : at && this.pinAt(at) ? "move" : "default";
    }
    cancel() {
        if (!this.editor.placing) return false;
        this.editor.placing = null;
        this.editor.redrawOver();
        this.editor.tell();
        return true;
    }
    leave() {
        this.editor.placing = null;
    }
    paint(c: CanvasRenderingContext2D, px: number) {
        const { at, editor } = this;
        frameOnly(editor, c, px);
        if (!at || !editor.placing) return;
        const pin = editor.map.pins.find((p) => p.place === editor.placing) ?? { place: editor.placing, x: 0, y: 0, stamp: "", size: 1, label: true };
        c.save();
        c.globalAlpha = 0.75;
        drawPin(c, { ...pin, x: at[0], y: at[1] }, editor.places.get(pin.place), editor.theme, ghosts, editor.pictures, px / (window.devicePixelRatio || 1), true);
        c.restore();
    }
}
