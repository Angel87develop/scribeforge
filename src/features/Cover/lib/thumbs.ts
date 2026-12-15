/// Small pictures of the designs and of the drawings, made one after another
/// so the window answers in between.

import { useEffect, useState } from "react";
import { artOf, paintArt } from "../engine/art";
import { drawCover } from "../engine/paint";
import { withDesign, type Design, type PageSize } from "./applyDesign";
import type { BookNames } from "./model";
import { sheetOf } from "./sheet";

const made = new Map<string, string>();
let queue: Promise<void> = Promise.resolve();

const breath = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

function ask(key: string, draw: () => HTMLCanvasElement): Promise<string> {
    const work = queue.then(async () => {
        const had = made.get(key);
        if (had) return had;
        await breath();
        if (made.size > 160) made.clear();
        const url = draw().toDataURL("image/jpeg", 0.88);
        made.set(key, url);
        return url;
    });
    queue = work.then(
        () => undefined,
        () => undefined,
    );
    return work;
}

/** Null while it is being drawn. */
function useDrawing(key: string, draw: () => HTMLCanvasElement): string | null {
    const [shown, setShown] = useState<{ key: string; url: string } | null>(null);
    const ready = made.get(key);
    useEffect(() => {
        let gone = false;
        ask(key, draw)
            .then((url) => !gone && setShown({ key, url }))
            .catch(() => undefined);
        return () => {
            gone = true;
        };
        // What it draws is all in the key.
    }, [key]);
    return ready ?? shown?.url ?? null;
}

/** Pixels that the drawings have across. */
const WIDE = 260;

/** The front of a design, with the names of the book. */
export function useDesignThumb(design: Design, page: PageSize, names: BookNames, fonts: readonly string[]): string | null {
    return useDrawing(`design ${design.id} ${page.width} ${page.height} ${names.title}|${names.author} ${fonts.length}`, () => {
        const cover = withDesign(design, page, fonts);
        const sheet = sheetOf(cover, 240);
        return drawCover(cover, sheet, { book: names, pictures: new Map(), k: WIDE / page.width, hints: false, once: true }, sheet.panels.front);
    });
}

export function useArtThumb(id: string, colors: readonly string[] | null): string | null {
    const art = artOf(id)!;
    const used = [...(colors ?? art.palettes[0])];
    return useDrawing(`art ${id} ${used.join()}`, () => {
        // A small page, for its shapes to be seen.
        const cover = { ground: { art: id, colors: used, seed: 5, scale: 1, grain: 0 }, width: 120, height: 150, paper: "cream", thickness: 6, bleed: 0, flaps: 0, spineUp: true } as Parameters<typeof sheetOf>[0];
        const sheet = sheetOf(cover, 150);
        const { x, w, h } = sheet.panels.front!;
        const k = 1.35;
        const canvas = document.createElement("canvas");
        canvas.width = w * k;
        canvas.height = h * k;
        const c = canvas.getContext("2d")!;
        c.scale(k, k);
        c.translate(-x, 0);
        paintArt(c, cover, sheet, k);
        return canvas;
    });
}
