/// Paints what grows on the ground.

import type { P } from "../../engine/pen";
import { Stroke } from "../../engine/ground/brushes";
import { FIRST_WATER, TERRAINS } from "../../engine/ground/raster";
import type { MapEditor } from "../MapEditor";
import type { Tool, Touch } from "../tool";
import { ring } from "./marks";

export class TerrainTool implements Tool {
    cursor = "crosshair";
    private at: P | null = null;
    private last: P | null = null;
    private stroke: Stroke | null = null;

    constructor(private readonly editor: MapEditor) {}

    down({ x, y, alt }: Touch) {
        const { editor } = this;
        if (alt) return editor.set("terrain", { index: this.under(x, y) });
        editor.ground.begin();
        this.stroke = new Stroke(editor.ground);
        this.last = [x, y];
        this.brush([x, y]);
    }
    move({ x, y }: Touch) {
        this.at = [x, y];
        if (this.stroke) this.brush([x, y]);
        this.editor.redrawOver();
    }
    up() {
        if (this.stroke) this.editor.endStroke();
        this.stroke = null;
    }
    hover(at: Touch | null) {
        this.at = at && [at.x, at.y];
        this.editor.redrawOver();
        return at?.alt ? "copy" : undefined;
    }

    private brush(to: P) {
        const { index, size, strength, soft } = this.editor.settings.terrain;
        this.stroke!.paint(this.last!, to, size / 2, index, strength, soft);
        this.last = to;
        this.editor.redrawGround();
    }
    /** The one there is most of. */
    private under(x: number, y: number): number {
        const { ground } = this.editor;
        const land = ground.isLand(x, y);
        let best = -1;
        let most = 0.4;
        TERRAINS.forEach((_, i) => {
            const k = i < FIRST_WATER === land ? ground.terrainAt(i, x, y) : 0;
            if (k > most) (most = k), (best = i);
        });
        return best;
    }

    paint(c: CanvasRenderingContext2D, px: number) {
        if (this.at) ring(c, this.at, this.editor.settings.terrain.size / 2, px);
    }
}
