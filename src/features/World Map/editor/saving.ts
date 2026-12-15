/// Stores an open map shortly after each change. The ground is a picture of
/// its own, so it is only stored again when it was touched.

import { api } from "../../../shared/ipc";
import { groundToPng } from "../engine/ground/store";
import { blobToDataUrl } from "../lib/assets";
import { withCell } from "../lib/distance";
import type { WorldMap } from "../lib/model";
import type { MapEditor } from "./MapEditor";

const WAIT_MS = 700;
/** The ground waits for a pause: it takes longer. */
const GROUND_WAIT_MS = 1600;

export class Saving {
    private timer = 0;
    private chain: Promise<void> = Promise.resolve();
    private asset: string | null;
    private turn: number;

    constructor(
        private readonly editor: MapEditor,
        /** With the ground not stored yet, as in a new map. */
        fresh: boolean,
        private readonly onSaved: (map: WorldMap) => void,
        private readonly onError: (message: string) => void,
    ) {
        this.asset = editor.map.ground;
        this.turn = fresh ? -1 : editor.groundTurn;
        editor.onChange = this.touch;
        if (fresh) this.touch();
    }

    touch = () => {
        window.clearTimeout(this.timer);
        this.timer = window.setTimeout(() => void this.flush(), this.turn === this.editor.groundTurn ? WAIT_MS : GROUND_WAIT_MS);
    };

    /** Stores what is pending and waits for it. */
    flush = (): Promise<void> => {
        if (!this.timer) return this.chain;
        window.clearTimeout(this.timer);
        this.timer = 0;
        this.chain = this.chain.then(() => this.store()).catch((e) => this.onError(String(e)));
        return this.chain;
    };

    private async store() {
        const { editor } = this;
        const { map, groundTurn } = editor;
        if (this.turn !== groundTurn) {
            this.asset = await api.addTextImage(await blobToDataUrl(await groundToPng(editor.ground)));
            this.turn = groundTurn;
        }
        // The size of the cells for the versions that only read it in map units.
        const kept = { ...map, ground: this.asset, look: withCell(map, map.look.gridLength) };
        await api.saveWorldMap(kept);
        this.onSaved(kept);
    }
}
