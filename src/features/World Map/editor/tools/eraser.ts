/// Rubs out what is drawn on the map.

import type { P } from "../../engine/pen";
import { wayOf } from "../../engine/scene/lines";
import { boxOf } from "../../engine/scene/things";
import * as edit from "../../lib/edit";
import { distanceTo } from "../hit";
import type { MapEditor } from "../MapEditor";
import type { Tool, Touch } from "../tool";
import { MARK, ring } from "./marks";

export class EraserTool implements Tool {
    cursor = "crosshair";
    private at: P | null = null;
    private rubbing = false;

    constructor(private readonly editor: MapEditor) {}

    down({ x, y }: Touch) {
        this.editor.hold();
        this.rubbing = true;
        this.rub(x, y);
    }
    move({ x, y }: Touch) {
        this.at = [x, y];
        if (this.rubbing) this.rub(x, y);
        this.editor.redrawOver();
    }
    up() {
        if (this.rubbing) this.editor.drop();
        this.rubbing = false;
    }
    hover(at: Touch | null) {
        this.at = at && [at.x, at.y];
        this.editor.redrawOver();
    }

    private rub(x: number, y: number) {
        const { editor } = this;
        const { size, things, lines, labels } = editor.settings.eraser;
        const { map, pictures } = editor;
        const radius = size / 2;
        const ids = new Set<string>();
        if (things)
            for (const thing of map.things) {
                // Anywhere between its foot and its middle.
                const { cx, cy } = boxOf(thing, pictures);
                if (Math.hypot(thing.x - x, thing.y - y) < radius || Math.hypot(cx - x, cy - y) < radius) ids.add(thing.id);
            }
        if (lines) for (const line of map.lines) if (distanceTo(wayOf(line), x, y) < radius) ids.add(line.id);
        if (labels) for (const label of map.labels) if (Math.hypot(label.x - x, label.y - y) < radius + label.size * 0.4) ids.add(label.id);
        if (ids.size) editor.live(edit.remove(map, ids));
    }

    paint(c: CanvasRenderingContext2D, px: number) {
        if (this.at) ring(c, this.at, this.editor.settings.eraser.size / 2, px, MARK);
    }
}
