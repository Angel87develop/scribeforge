/// What can be done with the pictures of the text: the changes to the
/// document, apart from how they are drawn (`TextImageView.ts`).
///
/// A picture is a block of its own (`PICTURE`) or part of a sentence
/// (`INLINE_PICTURE`). Both keep all that is known about it in one attribute,
/// `image`. The blocks that text runs beside, over or under are "floating":
/// they belong to the block after them.

import { Fragment, type Node as PmNode } from "@tiptap/pm/model";
import { NodeSelection, Selection, type EditorState, type Transaction } from "@tiptap/pm/state";
import type { ImageAlign, ImageLayout, TextImage } from "../../shared/ipc";

export const PICTURE = "textImage";
export const INLINE_PICTURE = "inlineImage";

export type PictureLayout = ImageLayout | "inline";

/** A picture and where it is in the document. */
export interface Picture {
    pos: number;
    image: TextImage;
    layout: PictureLayout;
}

/** Widths, as fractions of the width of the text. */
export const MIN_WIDTH = 0.05;
export const MAX_WRAP = 0.75;

/** A fraction without the noise of the last decimals. */
export const round = (n: number) => Math.round(n * 1e4) / 1e4;
export const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(n, max));

export const isPicture = (node: PmNode) => node.type.name === PICTURE || node.type.name === INLINE_PICTURE;
export const imageOf = (node: PmNode) => node.attrs.image as TextImage;
export const layoutOf = (node: PmNode): PictureLayout =>
    node.type.name === INLINE_PICTURE ? "inline" : (imageOf(node).layout ?? "line");

export function isFloating(node: PmNode | null | undefined): boolean {
    return node?.type.name === PICTURE && ["wrap", "behind", "front"].includes(layoutOf(node));
}

export function pictureAt(doc: PmNode, pos: number): Picture | null {
    const node = doc.nodeAt(pos);
    return node && isPicture(node) ? { pos, image: imageOf(node), layout: layoutOf(node) } : null;
}

export function selectedPicture({ selection, doc }: EditorState): Picture | null {
    return selection instanceof NodeSelection ? pictureAt(doc, selection.from) : null;
}

/** Where a block has to go to be before the one at `pos` and the floating
 *  pictures that belong to it. */
function beforeFloating(doc: PmNode, pos: number): number {
    while (pos > 0 && isFloating(doc.resolve(pos).nodeBefore)) pos--;
    return pos;
}

/** There is always somewhere to go on writing after a picture. */
function withTextAfter(tr: Transaction, pos: number): Transaction {
    if (!tr.doc.nodeAt(pos + 1)) tr.insert(pos + 1, tr.doc.type.schema.nodes.paragraph.create());
    return tr.setSelection(NodeSelection.create(tr.doc, pos)).scrollIntoView();
}

/** Put a new picture on a line of its own after the paragraph of the caret
 *  (before it, at its start), and leave it selected. */
export function insertPicture(state: EditorState, image: TextImage): Transaction {
    const { tr, schema } = state;
    const { $to } = state.selection;
    const node = schema.nodes[PICTURE].create({ image });

    let at = $to.pos;
    if ($to.depth > 0) {
        const block = $to.node(1);
        const start = $to.before(1);
        const empty = block.type === schema.nodes.paragraph && block.content.size === 0;
        if (empty && !isFloating(state.doc.resolve(start).nodeBefore)) {
            return withTextAfter(tr.replaceWith(start, $to.after(1), node), start);
        }
        const atStart = $to.depth === 1 && $to.parentOffset === 0;
        at = atStart ? beforeFloating(state.doc, start) : $to.after(1);
    }
    return withTextAfter(tr.insert(at, node), at);
}

/** Change a picture where it is. */
export function setPicture(state: EditorState, pos: number, image: TextImage): Transaction {
    return state.tr.setNodeAttribute(pos, "image", image);
}

/** Take a picture to another place: between two blocks, or inside a text for
 *  the ones that are part of a sentence. */
export function movePicture(state: EditorState, pos: number, target: number, image: TextImage): Transaction {
    const node = state.doc.nodeAt(pos);
    if (!node || target === pos || target === pos + 1) return setPicture(state, pos, image);
    const { tr } = state;
    const back = target < pos;
    tr.insert(target, node.type.create({ image }, null, node.marks));
    const old = back ? pos + 1 : pos;
    tr.delete(old, old + 1);
    return tr.setSelection(NodeSelection.create(tr.doc, back ? target : target - 1));
}

export function removePicture(state: EditorState, pos: number): Transaction {
    const tr = state.tr.delete(pos, pos + 1);
    return leavePicture(tr, pos);
}

/** Take the caret to the text after a picture, so typing does not replace it. */
export function leavePicture(tr: Transaction, after: number): Transaction {
    const $after = tr.doc.resolve(Math.min(after, tr.doc.content.size));
    if ($after.parent.inlineContent) return tr.setSelection(Selection.near($after));
    const text = Selection.findFrom($after, 1, true) ?? Selection.findFrom($after, -1, true);
    return text ? tr.setSelection(text) : tr;
}

/** How far from the left a picture is when it is aligned at that side. */
export function alignedX(width: number, align: ImageAlign): number {
    return align === "left" ? 0 : align === "right" ? round(1 - width) : round((1 - width) / 2);
}

/** Align the picture at `pos` to a side of the text. Null for the ones that
 *  go with their line or fill the page. */
export function alignPicture(state: EditorState, { pos, image, layout }: Picture, align: ImageAlign): Transaction | null {
    switch (layout) {
        case "line":
            return setPicture(state, pos, { ...image, align });
        case "wrap":
            return setPicture(state, pos, { ...image, align: align === "right" ? "right" : "left" });
        case "behind":
        case "front":
            return setPicture(state, pos, { ...image, x: alignedX(image.width, align) });
        default:
            return null;
    }
}

/** The picture as it starts in another layout. */
function relaid(image: TextImage, from: PictureLayout, to: ImageLayout): TextImage {
    const { x, y, align, ...rest } = image;
    const floating = from === "behind" || from === "front";
    // Which side it was at, to go on there.
    const right = floating ? (x ?? 0) + image.width / 2 > 0.5 : align === "right";
    switch (to) {
        case "wrap":
            return {
                ...rest,
                layout: to,
                align: right ? "right" : "left",
                width: image.width > MAX_WRAP ? 0.5 : image.width,
            };
        case "behind":
        case "front":
            return {
                ...rest,
                layout: to,
                x: floating ? x : from === "inline" ? 0 : alignedX(image.width, align ?? "center"),
                y: floating ? y : 0,
            };
        default:
            return { ...rest, layout: to };
    }
}

/** Whether a block has text that a picture can go beside, over or under. */
const hasText = (node: PmNode | null | undefined): node is PmNode => !!node && node.textContent !== "";

/** Change how a picture sits with the text. It stays near where it is. */
export function changeLayout(state: EditorState, { pos, image, layout }: Picture, to: PictureLayout): Transaction | null {
    if (to === layout) return null;
    if (to === "inline") return intoSentence(state, pos, image);
    if (layout === "inline") return outOfSentence(state, pos, relaid(image, layout, to));

    const next = relaid(image, layout, to);
    if (!isFloating(state.schema.nodes[PICTURE].create({ image: next }))) return setPicture(state, pos, next);
    // The text it needs may be only the one before it.
    const $pos = state.doc.resolve(pos);
    if (!hasText(blockAfter(state.doc, pos)) && hasText($pos.nodeBefore)) {
        return movePicture(state, pos, pos - $pos.nodeBefore.nodeSize, next).scrollIntoView();
    }
    return setPicture(state, pos, next);
}

/** The block after a picture, and after the floating ones next to it. */
function blockAfter(doc: PmNode, pos: number): PmNode | null {
    let at = pos + 1;
    while (isFloating(doc.nodeAt(at))) at++;
    return doc.nodeAt(at);
}

/** Make a picture part of the sentence after it, or else of the one before. */
function intoSentence(state: EditorState, pos: number, image: TextImage): Transaction {
    const { tr, schema } = state;
    const { x: _x, y: _y, align: _align, layout: _layout, whole: _whole, ...rest } = image;
    const node = schema.nodes[INLINE_PICTURE].create({ image: { ...rest, width: image.width > 0.5 ? 0.25 : image.width } });
    tr.delete(pos, pos + 1);

    const $pos = tr.doc.resolve(Math.min(pos, tr.doc.content.size));
    const takes = (selection: Selection | null) =>
        selection?.$from.parent.canReplaceWith(0, 0, node.type) ? selection : null;
    const after = takes(Selection.findFrom($pos, 1, true));
    const before = takes(Selection.findFrom($pos, -1, true));
    const chosen = after && (hasText(after.$from.parent) || !before) ? after : before;
    let at: number;
    if (chosen) {
        at = chosen.from;
        tr.insert(at, node);
    } else {
        tr.insert($pos.pos, schema.nodes.paragraph.create(null, node));
        at = $pos.pos + 1;
    }
    return tr.setSelection(NodeSelection.create(tr.doc, at)).scrollIntoView();
}

/** Take a picture out of its sentence, to go before or after that block. */
function outOfSentence(state: EditorState, pos: number, image: TextImage): Transaction {
    const { tr, schema } = state;
    const $pos = state.doc.resolve(pos);
    const start = $pos.before(1);
    const node = schema.nodes[PICTURE].create({ image });
    const alone = $pos.depth === 1 && $pos.parent.type === schema.nodes.paragraph && $pos.parent.content.size === 1;
    if (alone && state.doc.nodeAt($pos.after(1))) {
        return withTextAfter(tr.replaceWith(start, $pos.after(1), node), start);
    }
    tr.delete(pos, pos + 1);
    const atStart = $pos.depth === 1 && $pos.parentOffset === 0;
    const at = isFloating(node) ? start : atStart ? beforeFloating(tr.doc, start) : $pos.after(1) - 1;
    return withTextAfter(tr.insert(at, node), at);
}

/** Join two paragraphs that only have floating pictures between them. The
 *  pictures go before the resulting paragraph; `drop` is how much lower the
 *  second one was, as a fraction of the width of the text, so the ones over or
 *  under the text stay where they are. Null when they cannot be joined. */
export function joinPastPictures(state: EditorState, upper: number, lower: number, drop: number): Transaction | null {
    const { tr, doc } = state;
    const above = doc.nodeAt(upper);
    const below = doc.nodeAt(lower);
    if (!above?.isTextblock || !below?.isTextblock) return null;
    if (!above.canReplace(above.childCount, above.childCount, below.content)) return null;
    if (above.content.size === 0) return tr.delete(upper, upper + above.nodeSize).scrollIntoView();

    const pictures: PmNode[] = [];
    doc.nodesBetween(upper + above.nodeSize, lower, (node) => {
        const image = imageOf(node);
        const free = image.layout !== "wrap";
        pictures.push(node.type.create({ image: free ? { ...image, y: round((image.y ?? 0) + drop) } : image }));
        return false;
    });
    const end = upper + above.nodeSize;
    tr.delete(end, lower + below.nodeSize);
    tr.insert(end - 1, below.content);
    tr.insert(upper, Fragment.from(pictures));
    const caret = end - 1 + pictures.length;
    return tr.setSelection(Selection.near(tr.doc.resolve(caret))).scrollIntoView();
}
