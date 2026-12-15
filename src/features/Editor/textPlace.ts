/// A place in the text of a document that does not depend on the editor: the
/// block it is in, and how far. The book view goes with it from a page to the
/// text and back.

import type { Editor } from "@tiptap/core";

export interface TextPlace {
    doc: string;
    /** The block, as they are in the document. */
    block: number;
    /** How far in it, from 0 to 1. */
    at: number;
}

/** Where the caret is. */
export function placeOf(editor: Editor, doc: string): TextPlace {
    const { $head } = editor.state.selection;
    const block = $head.index(0);
    const node = editor.state.doc.maybeChild(block);
    if (!node || $head.depth === 0) return { doc, block, at: 0 };
    return { doc, block, at: node.content.size ? ($head.pos - $head.start(1)) / node.content.size : 0 };
}

/** Put the caret in a place, in the middle of the screen. */
export function goToPlace(editor: Editor, place: TextPlace) {
    const { doc } = editor.state;
    const block = Math.min(place.block, doc.childCount - 1);
    let start = 0;
    for (let i = 0; i < block; i++) start += doc.child(i).nodeSize;
    const node = doc.child(block);
    const inside = node.isLeaf ? start : start + 1 + Math.round(node.content.size * place.at);
    editor.chain().setTextSelection(inside).focus(undefined, { scrollIntoView: false }).run();

    const dom = editor.view.nodeDOM(start);
    if (!(dom instanceof HTMLElement)) return;
    const line = node.isLeaf ? dom : editor.view.domAtPos(inside).node;
    (line instanceof HTMLElement ? line : line.parentElement)?.scrollIntoView({ block: "center" });
    // Where it was, for a moment.
    const wash = "color-mix(in srgb, var(--accent) 22%, transparent)";
    dom.animate([{ backgroundColor: wash }, { backgroundColor: wash, offset: 0.4 }, { backgroundColor: "transparent" }], 1400);
}
