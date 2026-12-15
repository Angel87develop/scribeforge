/// Makes land rise from the sea, or sink.

import type { P } from "../../engine/pen";
import { brushLand, bucketLand, fillLand, softenLand } from "../../engine/ground/brushes";
import type { MapEditor } from "../MapEditor";
import type { Tool, Touch } from "../tool";
import { outline, path, ring } from "./marks";
import { simpler } from "../../engine/simpler";

export class LandTool implements Tool {
    cursor = "crosshair";
    private at: P | null = null;
    private from: P | null = null;
    private shape: P[] = [];
    private last: P | null = null;
    private other = false;

    constructor(private readonly editor: MapEditor) {}

    private get set() {
        return this.editor.settings.land;
    }
    /** Alt turns adding into taking away. */
    private get adds() {
        return (this.set.act === "add") !== this.other;
    }

    down({ x, y, alt }: Touch) {
        const { editor, set } = this;
        this.other = alt;
        if (set.shape === "bucket") return editor.reshape(() => bucketLand(editor.ground, [x, y], this.adds));
        if (set.shape === "brush" || set.act === "soften") {
            editor.ground.begin();
            this.last = [x, y];
            this.brush([x, y]);
        } else {
            this.from = [x, y];
            this.shape = [[x, y]];
        }
    }
    move({ x, y, shift }: Touch) {
        this.at = [x, y];
        if (this.last) this.brush([x, y]);
        else if (this.from) {
            if (this.set.shape === "lasso") this.shape.push([x, y]);
            else this.shape = this.figure(this.from, [x, y], shift);
        }
        this.editor.redrawOver();
    }
    up() {
        const { editor, shape } = this;
        if (this.last) editor.endStroke();
        else if (this.from && shape.length > 2) editor.reshape(() => fillLand(editor.ground, simpler(shape, 4), this.adds, this.set.rough));
        this.last = this.from = null;
        this.shape = [];
        this.other = false;
        editor.redrawOver();
    }
    hover(at: Touch | null) {
        this.at = at && [at.x, at.y];
        this.other = !!at?.alt;
        this.editor.redrawOver();
    }
    cancel() {
        if (!this.from) return false;
        this.from = null;
        this.shape = [];
        this.editor.redrawOver();
        return true;
    }

    private brush(to: P) {
        const { editor, set } = this;
        const radius = set.size / 2;
        if (set.act === "soften") softenLand(editor.ground, this.last!, to, radius);
        else brushLand(editor.ground, this.last!, to, radius, this.adds, set.rough);
        this.last = to;
        editor.redrawGround();
    }
    private figure([ax, ay]: P, [bx, by]: P, even: boolean): P[] {
        if (even) {
            const side = Math.max(Math.abs(bx - ax), Math.abs(by - ay));
            bx = ax + side * Math.sign(bx - ax || 1);
            by = ay + side * Math.sign(by - ay || 1);
        }
        if (this.set.shape === "box") return [[ax, ay], [bx, ay], [bx, by], [ax, by]];
        const [cx, cy, rx, ry] = [(ax + bx) / 2, (ay + by) / 2, Math.abs(bx - ax) / 2, Math.abs(by - ay) / 2];
        return Array.from({ length: 48 }, (_, i): P => [cx + Math.cos((i / 24) * Math.PI) * rx, cy + Math.sin((i / 24) * Math.PI) * ry]);
    }

    paint(c: CanvasRenderingContext2D, px: number) {
        const { at, set, shape } = this;
        if (shape.length > 1) {
            path(c, shape, true);
            c.fillStyle = this.adds ? "rgba(190, 214, 140, 0.35)" : "rgba(90, 160, 200, 0.35)";
            c.fill();
            outline(c, px);
        } else if (at && (set.shape === "brush" || set.act === "soften")) {
            ring(c, at, set.size / 2, px, set.act === "soften" ? "#fff2b8" : this.adds ? "#ffffff" : "#9fd8f2");
        }
    }
}
