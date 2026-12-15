/// Draws rivers, roads, walls and borders: freehand with the button down, or
/// point by point with clicks.

import type { P } from "../../engine/pen";
import { drawLine, drawRegion } from "../../engine/scene/lines";
import { stampOf } from "../../engine/stamps";
import * as edit from "../../lib/edit";
import type { MapLine } from "../../lib/model";
import type { MapEditor } from "../MapEditor";
import type { Tool, Touch } from "../tool";
import { knob, near } from "./marks";
import { simpler } from "../../engine/simpler";

const REACH = 11;

export class LineTool implements Tool {
    cursor = "crosshair";
    private points: P[] = [];
    private at: P | null = null;
    private free: P[] | null = null;
    private snapped: P | null = null;

    constructor(private readonly editor: MapEditor) {}

    private get set() {
        return this.editor.settings.lines;
    }

    /** The ends stick to towns and to the points of other lines, so a road
     *  arrives and a river flows into another. */
    private snap(x: number, y: number): P {
        const { map, pixel } = this.editor;
        const reach = REACH * pixel;
        let best: P = [Math.round(x), Math.round(y)];
        let least = reach;
        const see = (p: P) => {
            const d = Math.hypot(p[0] - x, p[1] - y);
            if (d < least) (least = d), (best = p);
        };
        if (this.points.length > 2) see(this.points[0]);
        map.pins.forEach((pin) => see([pin.x, pin.y]));
        map.lines.forEach((line) => line.points.forEach(see));
        for (const thing of map.things) if (stampOf(thing.stamp)?.group === "towns") see([thing.x, thing.y]);
        this.snapped = least < reach ? best : null;
        return best;
    }

    down({ x, y }: Touch) {
        const p = this.snap(x, y);
        const { points } = this;
        if (points.length > 2 && p === points[0]) return this.finish(true);
        this.points = [...points, p];
        this.free = [p];
        this.editor.redrawOver();
    }
    move({ x, y }: Touch) {
        this.at = [x, y];
        this.free?.push([x, y]);
        this.editor.redrawOver();
    }
    up({ x, y }: Touch) {
        const { free } = this;
        this.free = null;
        if (!free) return;
        const [ax, ay] = free[0];
        if (Math.max(...free.map(([bx, by]) => Math.hypot(bx - ax, by - ay))) < 14 * this.editor.pixel) return;
        const drawn = simpler(free, Math.max(2.5, 3 * this.editor.pixel));
        drawn[drawn.length - 1] = this.snap(x, y);
        this.points = [...this.points.slice(0, -1), ...drawn.map(([a, b]): P => [Math.round(a), Math.round(b)])];
        this.finish();
    }
    hover(at: Touch | null) {
        this.at = at && this.snap(at.x, at.y);
        this.editor.redrawOver();
    }
    double() {
        // The second click put a point over the last one.
        const n = this.points.length;
        if (n > 1 && near(this.points[n - 1], ...this.points[n - 2], 6 * this.editor.pixel)) this.points = this.points.slice(0, -1);
        this.finish();
    }
    key(e: KeyboardEvent) {
        if (!this.points.length) return false;
        if (e.key === "Enter") return this.finish(), true;
        return (e.key === "Backspace" || e.key === "Delete") && this.undo();
    }
    undo() {
        if (!this.points.length) return false;
        this.points = this.points.slice(0, -1);
        this.editor.redrawOver();
        return true;
    }
    cancel() {
        if (!this.points.length) return false;
        this.points = [];
        this.free = null;
        this.editor.redrawOver();
        return true;
    }
    leave() {
        this.finish();
    }

    private line(points: P[]): MapLine {
        const { kind, width, color, straight } = this.set;
        return { id: crypto.randomUUID(), kind, points, width: width[kind], color, name: "", straight };
    }
    private finish(closed = false) {
        let { points } = this;
        this.points = [];
        this.free = null;
        // The last point of a kingdom is the first one again.
        if (this.set.kind === "region") {
            const [first, last] = [points[0], points[points.length - 1]];
            if (points.length > 3 && near(first, ...last, 20 * this.editor.pixel)) points = points.slice(0, -1);
        } else if (closed) points = [...points, points[0]];
        const line = this.line(points);
        if (points.length < (line.kind === "region" ? 3 : 2)) return this.editor.redrawOver();
        this.editor.change((map) => edit.add(map, { lines: [line] }));
    }

    paint(c: CanvasRenderingContext2D, px: number) {
        const { points, at, free, snapped } = this;
        const { theme } = this.editor;
        const shown = free && free.length > 2 ? [...points.slice(0, -1), ...free] : at && points.length ? [...points, at] : points;
        if (shown.length > 1) {
            const line = this.line(shown);
            if (line.kind !== "region") drawLine(c, line, theme);
            else if (shown.length > 2) drawRegion(c, line, theme);
            else drawLine(c, { ...line, kind: "border" }, theme);
        }
        if (!free || free.length < 3) for (const p of points) knob(c, p, px, { round: true, size: 3.5 });
        if (snapped) knob(c, snapped, px, { round: true, size: 6, full: true });
    }
}
