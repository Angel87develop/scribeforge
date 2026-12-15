/// Moving what is selected: the same for every tool that selects.

import * as edit from "../../lib/edit";
import type { Found } from "../../lib/edit";
import type { WorldMap } from "../../lib/model";
import type { MapEditor } from "../MapEditor";
import type { Touch } from "../tool";

/** Pixels that the pointer goes before anything moves. */
const START = 4;

export const idOf = (found: Found) => (found.type === "pin" ? found.item.place : found.item.id);

export class Dragging {
    private base: WorldMap | null = null;
    private from: Touch | null = null;

    constructor(private readonly editor: MapEditor) {}

    get going() {
        return this.from !== null;
    }
    start(at: Touch) {
        this.from = at;
        this.base = null;
    }
    move(at: Touch) {
        const { editor, from } = this;
        if (!from) return;
        if (!this.base) {
            if (Math.hypot(at.sx - from.sx, at.sy - from.sy) < START) return;
            this.base = editor.hold();
            if (from.alt) {
                // The copies stay and these go.
                const made = edit.copiesOf(this.base, editor.selection);
                this.base = edit.add(this.base, made);
                editor.selection = new Set([...made.things, ...made.labels, ...made.lines].map((x) => x.id));
            }
        }
        let dx = at.x - from.x;
        let dy = at.y - from.y;
        if (at.shift) Math.abs(dx) > Math.abs(dy) ? (dy = 0) : (dx = 0);
        editor.live(edit.moveBy(this.base, editor.selection, dx, dy));
    }
    /** True when something moved. */
    end(): boolean {
        const moved = this.base !== null;
        if (moved) this.editor.drop();
        this.base = this.from = null;
        return moved;
    }
}
