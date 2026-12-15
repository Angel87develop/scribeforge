/// Measures distances.

import type { P } from "../../engine/pen";
import { lengthOf } from "../../engine/scene/lines";
import { shortDistance } from "../../lib/distance";
import type { MapEditor } from "../MapEditor";
import type { Tool, Touch } from "../tool";
import { knob, MARK, outline, path, tag } from "./marks";

export class RulerTool implements Tool {
    cursor = "crosshair";
    private at: P | null = null;
    private done = false;

    constructor(private readonly editor: MapEditor) {}

    down({ x, y }: Touch) {
        const { editor } = this;
        if (this.done) editor.measured = [];
        this.done = false;
        editor.measured = [...editor.measured, [x, y]];
        editor.redrawOver();
        editor.tell();
    }
    move({ x, y }: Touch) {
        this.at = [x, y];
        this.editor.redrawOver();
    }
    up({ x, y }: Touch) {
        // Dragged from one point to another.
        const { measured, pixel } = this.editor;
        const last = measured[measured.length - 1];
        if (last && Math.hypot(last[0] - x, last[1] - y) > 12 * pixel) {
            this.down({ x, y } as Touch);
            if (measured.length === 1) this.done = true;
        }
    }
    hover(at: Touch | null) {
        this.at = at && [at.x, at.y];
        this.editor.redrawOver();
    }
    double() {
        this.done = true;
        this.editor.redrawOver();
    }
    cancel() {
        const { editor } = this;
        if (!editor.measured.length) return false;
        editor.measured = [];
        editor.redrawOver();
        editor.tell();
        return true;
    }
    leave() {
        this.cancel();
    }

    paint(c: CanvasRenderingContext2D, px: number) {
        const { at, editor } = this;
        const points = at && !this.done && editor.measured.length ? [...editor.measured, at] : editor.measured;
        if (points.length > 1) {
            path(c, points);
            outline(c, px, MARK, 2.2);
        }
        for (const p of editor.measured) knob(c, p, px, { round: true });
        const end = points[points.length - 1];
        if (points.length > 1) tag(c, shortDistance(editor.map, lengthOf(points), editor.language), end[0], end[1], px);
    }
}
