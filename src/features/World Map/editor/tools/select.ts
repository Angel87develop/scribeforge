/// Selects what is on the map, and moves it, turns it and changes its size.

import type { P } from "../../engine/pen";
import { wayOf } from "../../engine/scene/lines";
import type { Box } from "../../engine/scene/things";
import * as edit from "../../lib/edit";
import type { MapLine, WorldMap } from "../../lib/model";
import { around, boxesOf, cornersOf, distanceTo, hit, within } from "../hit";
import type { MapEditor } from "../MapEditor";
import type { Tool, Touch } from "../tool";
import { Dragging, idOf } from "./dragging";
import { knob, MARK, near, outline, path } from "./marks";

/** In pixels of the page. */
const REACH = 9;
const STEM = 26;

type Grip = { kind: "corner"; origin: P; far: number } | { kind: "turn"; middle: P; from: number } | { kind: "point"; line: string; at: number };

/** The handles of a frame. */
function handles(box: Box, px: number): { corners: P[]; turn: P; top: P } {
    const pad = 5 * px;
    const corners = cornersOf({ ...box, w: box.w + pad * 2, h: box.h + pad * 2 });
    const top: P = [(corners[0][0] + corners[1][0]) / 2, (corners[0][1] + corners[1][1]) / 2];
    const a = (box.turn * Math.PI) / 180;
    return { corners, top, turn: [top[0] + Math.sin(a) * STEM * px, top[1] - Math.cos(a) * STEM * px] };
}

export class SelectTool implements Tool {
    cursor = "default";
    private readonly dragging: Dragging;
    private grip: Grip | null = null;
    private base: WorldMap | null = null;
    private area: [P, P] | null = null;
    private over: string | null = null;

    constructor(private readonly editor: MapEditor) {
        this.dragging = new Dragging(editor);
    }

    private get frame(): Box | null {
        return around(boxesOf(this.editor.sight, this.editor.selection));
    }
    private get line(): MapLine | null {
        const one = this.editor.one;
        return one?.type === "line" ? one.item : null;
    }

    private gripAt(x: number, y: number): Grip | null {
        const { editor, line } = this;
        const reach = REACH * editor.pixel;
        if (line) {
            const at = line.points.findIndex((p) => near(p, x, y, reach));
            return at < 0 ? null : { kind: "point", line: line.id, at };
        }
        const { frame } = this;
        if (!frame) return null;
        const { corners, turn } = handles(frame, editor.pixel);
        if (near(turn, x, y, reach) && editor.one?.type !== "pin") return { kind: "turn", middle: [frame.cx, frame.cy], from: Math.atan2(y - frame.cy, x - frame.cx) };
        const corner = corners.findIndex((p) => near(p, x, y, reach));
        if (corner < 0) return null;
        const origin = corners[(corner + 2) % 4];
        return { kind: "corner", origin, far: Math.hypot(x - origin[0], y - origin[1]) };
    }

    down(at: Touch) {
        const { editor } = this;
        const { x, y } = at;
        this.grip = this.gripAt(x, y);
        if (this.grip?.kind === "point" && at.alt) return this.dropPoint(this.grip.line, this.grip.at);
        if (this.grip) return void (this.base = editor.hold());
        const found = hit(editor.sight, x, y, REACH * editor.pixel * 0.7);
        if (!found) {
            if (!at.shift) editor.select(edit.NOTHING);
            this.area = [[x, y], [x, y]];
            return;
        }
        const id = idOf(found);
        if (at.shift) {
            const next = new Set(editor.selection);
            if (!next.delete(id)) next.add(id);
            editor.select(next);
        } else if (!editor.selection.has(id)) editor.select(new Set([id]));
        if (editor.selection.has(id)) this.dragging.start(at);
    }

    move(at: Touch) {
        const { editor, grip, base, area } = this;
        const { x, y } = at;
        if (grip && base) {
            const ids = editor.selection;
            if (grip.kind === "corner") {
                const k = Math.max(0.05, Math.hypot(x - grip.origin[0], y - grip.origin[1]) / (grip.far || 1));
                editor.live(edit.scaleFrom(base, ids, k, grip.origin));
            } else if (grip.kind === "turn") {
                let degrees = ((Math.atan2(y - grip.middle[1], x - grip.middle[0]) - grip.from) * 180) / Math.PI;
                if (at.shift) degrees = Math.round(degrees / 15) * 15;
                editor.live(edit.turnBy(base, ids, degrees, grip.middle, ids.size === 1));
            } else {
                editor.live(edit.patchLines(base, ids, { points: base.lines.find((l) => l.id === grip.line)!.points.map((p, i): P => (i === grip.at ? [Math.round(x), Math.round(y)] : p)) }));
            }
        } else if (area) {
            this.area = [area[0], [x, y]];
            editor.redrawOver();
        } else this.dragging.move(at);
    }

    up(at: Touch) {
        const { editor, area } = this;
        if (this.grip) editor.drop();
        else if (area) {
            const found = within(editor.sight, ...area);
            if (found.size) editor.select(at.shift ? new Set([...editor.selection, ...found]) : found);
        }
        this.dragging.end();
        this.grip = this.base = this.area = null;
        editor.redrawOver();
    }

    hover(at: Touch | null) {
        const { editor } = this;
        const grip = at && this.gripAt(at.x, at.y);
        const found = at && !grip ? hit(editor.sight, at.x, at.y, REACH * editor.pixel * 0.7) : null;
        const over = found && idOf(found);
        if (over !== this.over) {
            this.over = over;
            editor.redrawOver();
        }
        if (!grip) return found ? "move" : "default";
        return grip.kind === "corner" ? "nwse-resize" : grip.kind === "turn" ? "grab" : "move";
    }

    /** On a line, adds a point to it. On a place, opens what is inside. */
    double(at: Touch) {
        const { editor, line } = this;
        const { x, y } = at;
        if (line && distanceTo(wayOf(line), x, y) < REACH * editor.pixel + line.width) {
            if (line.points.some((p) => near(p, x, y, REACH * editor.pixel))) return;
            let best = 0;
            let least = Infinity;
            const ring = line.kind === "region" ? [...line.points, line.points[0]] : line.points;
            for (let i = 1; i < ring.length; i++) {
                const d = distanceTo([ring[i - 1], ring[i]], x, y);
                if (d < least) (least = d), (best = i);
            }
            const points = [...line.points.slice(0, best), [Math.round(x), Math.round(y)] as P, ...line.points.slice(best)];
            return editor.change((map) => edit.patchLines(map, new Set([line.id]), { points }));
        }
        const one = editor.one;
        if (one?.type === "pin") editor.onOpenPlace(one.item.place);
    }
    private dropPoint(id: string, at: number) {
        this.editor.change((map) => {
            const line = map.lines.find((l) => l.id === id)!;
            if (line.points.length <= (line.kind === "region" ? 3 : 2)) return map;
            return edit.patchLines(map, new Set([id]), { points: line.points.filter((_, i) => i !== at) });
        });
        this.grip = null;
    }

    paint(c: CanvasRenderingContext2D, px: number) {
        const { editor, line, area, over } = this;
        const { selection, sight } = editor;
        if (over && !selection.has(over)) {
            const box = boxesOf(sight, new Set([over]))[0];
            if (box) path(c, cornersOf(box), true), outline(c, px, "#ffffff", 1.2);
        }
        if (line) {
            path(c, wayOf(line));
            outline(c, px, MARK, 1.2);
            for (const p of line.points) knob(c, p, px, { round: true, size: 4 });
        } else if (selection.size) {
            const boxes = boxesOf(sight, selection);
            if (boxes.length > 1 && boxes.length < 400) for (const box of boxes) path(c, cornersOf(box), true), outline(c, px, "rgba(255,255,255,0.8)", 0.8);
            const frame = around(boxes);
            if (frame) {
                const { corners, top, turn } = handles(frame, px);
                path(c, corners, true);
                outline(c, px, MARK, 1.4);
                if (editor.one?.type !== "pin") {
                    path(c, [top, turn]);
                    outline(c, px, MARK, 1.4);
                    knob(c, turn, px, { round: true });
                }
                for (const p of corners) knob(c, p, px);
            }
        }
        if (area) {
            const [[ax, ay], [bx, by]] = area;
            c.beginPath();
            c.rect(ax, ay, bx - ax, by - ay);
            c.fillStyle = "rgba(226, 72, 45, 0.12)";
            c.fill();
            outline(c, px, MARK, 1);
        }
    }
}

/** The selection, when its handles would not answer. */
export function frameOnly(editor: MapEditor, c: CanvasRenderingContext2D, px: number) {
    const frame = around(boxesOf(editor.sight, editor.selection));
    if (frame) path(c, handles(frame, px).corners, true), outline(c, px, MARK, 1.4);
}

/** Looks around: a click selects and nothing moves. The stage moves the map
 *  while the button is down. */
export class HandTool implements Tool {
    cursor = "grab";

    constructor(private readonly editor: MapEditor) {}

    down() {}
    move() {}
    up({ x, y }: Touch) {
        const { editor } = this;
        const found = hit(editor.sight, x, y, REACH * editor.pixel * 0.7);
        editor.select(found ? new Set([idOf(found)]) : edit.NOTHING);
    }
    double({ x, y }: Touch) {
        const found = hit(this.editor.sight, x, y, REACH * this.editor.pixel);
        if (found?.type === "pin") this.editor.onOpenPlace(found.item.place);
    }
    paint(c: CanvasRenderingContext2D, px: number) {
        frameOnly(this.editor, c, px);
    }
}
