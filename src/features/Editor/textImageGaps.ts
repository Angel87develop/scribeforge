/// The places between the blocks of a document where a picture can be dropped.
///
/// Heights are measured from the top of the text, so they stay valid while the
/// document scrolls.

import type { EditorView } from "@tiptap/pm/view";
import { isFloating } from "./textImageCommands";

export interface Gap {
    /** The block after the gap; null at the end of the document. */
    block: HTMLElement | null;
    /** The block before it, not counting floating pictures. */
    previous: HTMLElement | null;
    /** Position right before the block, to belong to it... */
    own: number;
    /** ...and before the floating pictures that already do. */
    before: number;
    /** Where the block starts. */
    top: number;
    /** The middle of the gap. */
    middle: number;
}

export function blockGaps(view: EditorView): Gap[] {
    const origin = view.dom.getBoundingClientRect().top;
    const gaps: Gap[] = [];
    let previous: HTMLElement | null = null;
    let before = 0;
    let end = 0;
    view.state.doc.forEach((node, pos) => {
        const block = view.nodeDOM(pos);
        if (isFloating(node) || !(block instanceof HTMLElement)) return;
        const rect = block.getBoundingClientRect();
        const top = rect.top - origin;
        gaps.push({ block, previous, own: pos, before, top, middle: previous ? (end + top) / 2 : top });
        previous = block;
        before = pos + node.nodeSize;
        end = rect.bottom - origin;
    });
    gaps.push({ block: null, previous, own: view.state.doc.content.size, before, top: end, middle: end });
    return gaps;
}

/** The gap nearest to a height. */
export function nearestGap(gaps: Gap[], y: number): Gap {
    return gaps.reduce((best, gap) => (Math.abs(gap.middle - y) < Math.abs(best.middle - y) ? gap : best));
}

/** The gap before the block that is at a height. */
export function gapOfBlock(gaps: Gap[], y: number): Gap {
    const blocks = gaps.filter((gap) => gap.block);
    return blocks.filter((gap) => gap.top <= y).pop() ?? blocks[0] ?? gaps[0];
}

/** Whether a picture at `pos` is in this gap already. */
export const isInGap = (gap: Gap, pos: number) => gap.before <= pos && pos < gap.own;

/** Where a picture over or under the text is drawn from when it is in a gap:
 *  under the block above and its margin. */
export function gapStart(view: EditorView, { previous }: Gap): number {
    if (!previous) return 0;
    const margin = parseFloat(getComputedStyle(previous).marginBottom) || 0;
    return previous.getBoundingClientRect().bottom + margin - view.dom.getBoundingClientRect().top;
}
