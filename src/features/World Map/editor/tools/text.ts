/// Writes on the map.

import * as edit from "../../lib/edit";
import { t } from "../../../../shared/i18n";
import { hit } from "../hit";
import type { MapEditor } from "../MapEditor";
import type { Tool, Touch } from "../tool";
import { Dragging, idOf } from "./dragging";
import { SelectTool } from "./select";

export class TextTool implements Tool {
    cursor = "text";
    private readonly dragging: Dragging;
    private readonly select: SelectTool;
    private inner = false;

    constructor(private readonly editor: MapEditor) {
        this.dragging = new Dragging(editor);
        this.select = new SelectTool(editor);
    }

    private labelAt({ x, y }: Touch) {
        const found = hit(this.editor.sight, x, y, 6 * this.editor.pixel);
        return found?.type === "label" ? found : null;
    }

    down(at: Touch) {
        const { editor } = this;
        // The handles of the one being written keep working.
        if (editor.one?.type === "label" && /resize|grab/.test(this.select.hover(at) ?? "")) {
            this.inner = true;
            return this.select.down(at);
        }
        const found = this.labelAt(at);
        if (found) {
            editor.select(new Set([idOf(found)]));
            return this.dragging.start(at);
        }
        const id = crypto.randomUUID();
        editor.change((map) => edit.add(map, { labels: [{ ...editor.settings.text, id, text: t("Name"), x: Math.round(at.x), y: Math.round(at.y), turn: 0 }] }));
        editor.select(new Set([id]));
        editor.write?.();
    }
    move(at: Touch) {
        if (this.inner) this.select.move(at);
        else this.dragging.move(at);
    }
    up(at: Touch) {
        if (this.inner) this.select.up(at);
        else if (this.dragging.going && !this.dragging.end()) this.editor.write?.();
        this.inner = false;
    }
    hover(at: Touch | null) {
        const cursor = this.editor.one?.type === "label" ? this.select.hover(at) : undefined;
        if (cursor && /resize|grab/.test(cursor)) return cursor;
        return at && this.labelAt(at) ? "move" : "text";
    }
    paint(c: CanvasRenderingContext2D, px: number) {
        this.select.paint(c, px);
    }
}
