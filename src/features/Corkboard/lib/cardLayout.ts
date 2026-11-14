/// Constants and pure helpers for the corkboard: card size, the grid, the
/// excerpt, and how a folder remembers its mode.

import type { CardPos, RichDoc } from "../../../shared/ipc";

export const EXCERPT_CHARS = 400;
export const SAVE_DELAY_MS = 600;
export const CARD_W = 220;
export const CARD_H = 190;
export const GAP = 22;
export const PAD = 16;
export const TINT_KEY = "sf.cork.tint";
export const modeKey = (folder: string) => `sf.cork.mode.${folder}`;

export function isFolderKind(kind: string): boolean {
    return kind === "folder" || kind.endsWith("_root");
}

/** Plain text of a RichDoc, for the card excerpt. */
export function richDocToPlain(doc: RichDoc): string {
    return doc.blocks
        .map((b) => {
            if (b.type === "code_block") return b.text ?? "";
            const spans = b.spans ?? (b.items ?? []).flatMap((i) => i.spans ?? []);
            return spans.map((s) => s.text).join("");
        })
        .filter((t) => t.trim().length > 0)
        .join("\n");
}

/** Where card `i` sits on the grid, for cards without a free position. */
export function slot(i: number, cols: number): CardPos {
    return { x: PAD + (i % cols) * (CARD_W + GAP), y: PAD + Math.floor(i / cols) * (CARD_H + GAP) };
}
