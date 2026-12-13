/// A picture as it is drawn in the editor, and what the mouse does to it:
/// select it, drag its corners to resize it, drag it to another place.
///
/// While the mouse moves only what is drawn changes. The document changes
/// once, on release, so each of these is a single step to undo.

import type { Editor } from "@tiptap/core";
import type { Node as PmNode } from "@tiptap/pm/model";
import { NodeSelection } from "@tiptap/pm/state";
import type { EditorView, NodeView } from "@tiptap/pm/view";
import type { ImageAlign, TextImage } from "../../shared/ipc";
import { t } from "../../shared/i18n";
import { loadedTextImage, loadTextImage } from "../Text Images/lib/imageStore";
import {
    alignedX,
    clamp,
    imageOf,
    INLINE_PICTURE,
    layoutOf,
    MAX_WRAP,
    MIN_WIDTH,
    movePicture,
    round,
    setPicture,
    type PictureLayout,
} from "./textImageCommands";
import { blockGaps, gapOfBlock, gapStart, isInGap, nearestGap, type Gap } from "./textImageGaps";
import { scrollerOf, trackMouse } from "./trackMouse";

/** Widths that the corners stick to. */
const STOPS = [0.25, 1 / 3, 0.5, 2 / 3, 0.75, 1];
const STICK = 0.012;
/** Width of the copy that follows the mouse, at most. */
const GHOST = 220;

const views = new WeakMap<globalThis.Node, PictureView>();

/** The drawing of the picture at `pos`. */
export function pictureView(view: EditorView, pos: number): PictureView | null {
    const dom = view.nodeDOM(pos);
    return (dom && views.get(dom)) ?? null;
}

/** The picture under the text at a point of the screen. */
export function pictureBehind(view: EditorView, x: number, y: number): PictureView | null {
    for (const element of document.elementsFromPoint(x, y)) {
        const dom = element.closest<HTMLElement>(".text-image[data-layout=behind]");
        if (dom && view.dom.contains(dom)) return views.get(dom) ?? null;
    }
    return null;
}

/** Space there is for a picture, in pixels. */
interface Room {
    /** Width of the text. */
    width: number;
    /** Where the text starts. */
    left: number;
    /** Margins of the paper at each side, which the pictures over and under
     *  the text can use. */
    before: number;
    after: number;
}

export class PictureView implements NodeView {
    readonly dom: HTMLElement;
    readonly frame: HTMLElement;
    private readonly img = document.createElement("img");
    private readonly badge = document.createElement("span");
    private readonly note = document.createElement("span");
    private image: TextImage;
    /** Id of the picture that is being drawn. */
    private drawn = "";

    constructor(
        private node: PmNode,
        private readonly editor: Editor,
        private readonly getPos: () => number | undefined,
    ) {
        const inline = node.type.name === INLINE_PICTURE;
        this.dom = document.createElement(inline ? "span" : "div");
        this.dom.className = "text-image";
        this.frame = document.createElement("span");
        this.frame.className = "text-image-frame";
        this.img.draggable = false;
        this.img.alt = "";
        this.badge.className = "text-image-badge";
        this.note.className = "text-image-note";
        this.note.textContent = t("This picture is not in the project file.");
        this.frame.append(this.img, this.note, this.tools());
        this.dom.append(this.frame);
        views.set(this.dom, this);

        this.image = imageOf(node);
        this.show(this.image);
        this.dom.addEventListener("mousedown", (e) => {
            if (e.button === 0 || e.button === 2) this.grab(e);
        });
    }

    update(node: PmNode): boolean {
        if (node.type !== this.node.type) return false;
        this.node = node;
        this.image = imageOf(node);
        this.show(this.image);
        return true;
    }

    selectNode() {
        this.dom.classList.add("selected");
    }

    deselectNode() {
        this.dom.classList.remove("selected");
    }

    /** The mouse on the picture is handled here, not by the editor. */
    stopEvent(event: Event) {
        return event.type.startsWith("mouse") || event.type === "click" || event.type === "dblclick";
    }

    ignoreMutation() {
        return true;
    }

    private get layout(): PictureLayout {
        return layoutOf(this.node);
    }

    /** Over or under the text, where it can be anywhere. */
    private get free(): boolean {
        return this.layout === "behind" || this.layout === "front";
    }

    /** Draw it like this, without changing the document. */
    show(image: TextImage) {
        const { dom } = this;
        dom.dataset.layout = this.node.type.name === INLINE_PICTURE ? "inline" : (image.layout ?? "line");
        dom.dataset.align = image.align ?? "center";
        dom.dataset.fit = image.whole ? "whole" : "fill";
        dom.style.setProperty("--w", String(image.width));
        dom.style.setProperty("--x", String(image.x ?? 0));
        dom.style.setProperty("--y", String(image.y ?? 0));
        dom.style.setProperty("--ratio", String(image.ratio));
        this.img.style.opacity = String(image.opacity ?? 1);
        this.load(image.id);
    }

    private load(id: string) {
        if (id === this.drawn) return;
        this.drawn = id;
        const { dataset } = this.dom;
        const draw = (url: string) => {
            if (this.drawn !== id) return;
            this.img.src = url;
            delete dataset.state;
        };
        const ready = loadedTextImage(id);
        if (ready) return draw(ready);
        dataset.state = "loading";
        loadTextImage(id).then(draw, () => {
            if (this.drawn !== id) return;
            this.img.removeAttribute("src");
            dataset.state = "missing";
        });
    }

    /** Corners to resize it, and a grip to move the ones under the text. */
    private tools(): HTMLElement {
        const tools = document.createElement("span");
        tools.className = "text-image-tools";
        for (const y of [-1, 1] as const) {
            for (const x of [-1, 1] as const) {
                const corner = document.createElement("span");
                corner.className = "text-image-corner";
                corner.dataset.corner = `${y < 0 ? "n" : "s"}${x < 0 ? "w" : "e"}`;
                corner.addEventListener("mousedown", (e) => {
                    if (e.button !== 0) return;
                    e.preventDefault();
                    e.stopPropagation();
                    this.resize(e, x, y);
                });
                tools.append(corner);
            }
        }
        const grip = document.createElement("span");
        grip.className = "text-image-grip";
        grip.title = t("Drag to move");
        tools.append(grip, this.badge);
        return tools;
    }

    /** Select it, and take it with the mouse if this becomes a drag. */
    grab(e: MouseEvent) {
        const pos = this.getPos();
        const { view } = this.editor;
        if (pos === undefined || !view.editable) return;
        e.preventDefault();
        view.focus();
        const { selection } = view.state;
        if (!(selection instanceof NodeSelection && selection.from === pos)) {
            view.dispatch(view.state.tr.setSelection(NodeSelection.create(view.state.doc, pos)));
        }
        if (e.button !== 0) return;
        if (this.free) this.moveFreely(e);
        else this.moveInText(e);
    }

    private commit(image: TextImage) {
        const pos = this.getPos();
        const { view } = this.editor;
        if (pos !== undefined) view.dispatch(setPicture(view.state, pos, image));
    }

    private room(): Room {
        const text = this.layout === "inline" ? this.dom.parentElement! : this.editor.view.dom;
        const paper = this.editor.view.dom.parentElement!.getBoundingClientRect();
        const { left } = text.getBoundingClientRect();
        const width = text.clientWidth;
        return { width, left, before: left - paper.left, after: paper.right - left - width };
    }

    // -----------------------------------------------------------------------
    // Resizing
    // -----------------------------------------------------------------------

    private resize(start: MouseEvent, toRight: -1 | 1, down: -1 | 1) {
        const { image, layout, free, badge } = this;
        const room = this.room();
        // A centred picture grows at both sides.
        const speed = layout === "line" && (image.align ?? "center") === "center" ? 2 : 1;
        const x = image.x ?? 0;
        const max = !free
            ? layout === "wrap"
                ? MAX_WRAP
                : 1
            : toRight < 0
              ? x + image.width + room.before / room.width
              : 1 + room.after / room.width - x;
        let next = image;

        trackMouse(start, {
            move: (e) => {
                this.dom.classList.add("resizing");
                const dx = (e.clientX - start.clientX) * toRight;
                const dy = (e.clientY - start.clientY) * down * image.ratio;
                const by = (Math.abs(dx) > Math.abs(dy) ? dx : dy) * speed;
                const wanted = image.width + by / room.width;
                const stop = STOPS.find((s) => Math.abs(s - wanted) < STICK);
                const width = round(clamp(stop ?? wanted, MIN_WIDTH, max));
                const wider = width - image.width;
                next = { ...image, width };
                // The opposite corner does not move.
                if (free && toRight < 0) next.x = round(x - wider);
                if (free && down < 0) next.y = round((image.y ?? 0) - wider / image.ratio);
                badge.textContent = `${Math.round(width * 100)} %`;
                this.show(next);
            },
            end: (done) => {
                this.dom.classList.remove("resizing");
                if (done) this.commit(next);
                else this.show(image);
            },
        });
    }

    // -----------------------------------------------------------------------
    // Moving
    // -----------------------------------------------------------------------

    /** Over or under the text: it goes wherever it is left. */
    private moveFreely(start: MouseEvent) {
        const { frame } = this;
        const text = this.editor.view.dom;
        const from = frame.getBoundingClientRect();
        const paper = text.parentElement!.getBoundingClientRect();
        const end = text.getBoundingClientRect().bottom;
        const scroller = scrollerOf(text);
        const scrolled = scroller.scrollTop;

        trackMouse(start, {
            scroller,
            move: (e) => {
                const down = e.clientY - start.clientY + scroller.scrollTop - scrolled;
                const dx = clamp(e.clientX - start.clientX, paper.left - from.left, paper.right - from.right);
                const dy = clamp(down, paper.top - from.top, end - from.top);
                // A transform would take it out from under the text.
                frame.style.marginLeft = `${dx}px`;
                frame.style.top = `${dy}px`;
            },
            end: (done) => {
                const at = frame.getBoundingClientRect();
                frame.style.marginLeft = frame.style.top = "";
                if (done) this.dropFreely(at);
            },
        });
    }

    /** Leave it there, tied to the block it starts at. */
    private dropFreely(at: DOMRect) {
        const pos = this.getPos();
        if (pos === undefined) return;
        const { view } = this.editor;
        const room = this.room();
        const origin = view.dom.getBoundingClientRect().top;
        const gap = gapOfBlock(blockGaps(view), at.top - origin);
        const stays = isInGap(gap, pos);
        const top = stays ? this.dom.getBoundingClientRect().top - origin : gapStart(view, gap);
        const x = round((at.left - room.left) / room.width);
        const y = round((at.top - origin - top) / room.width);
        view.dispatch(movePicture(view.state, pos, stays ? pos : gap.own, { ...this.image, x, y }));
    }

    /** The other ones go between two blocks, or to another place in a
     *  sentence. A copy follows the mouse, and a mark shows where. */
    private moveInText(start: MouseEvent) {
        const { view } = this.editor;
        const { layout } = this;
        const inline = layout === "inline";
        const rect = this.frame.getBoundingClientRect();
        const room = this.room();
        const gaps = inline ? [] : blockGaps(view);
        const scroller = scrollerOf(view.dom);
        const ghost = this.img.cloneNode() as HTMLElement;
        ghost.className = "text-image-ghost";
        ghost.style.width = `${Math.min(rect.width, GHOST)}px`;
        const mark = document.createElement("div");
        mark.className = "text-image-target";
        let target: { pos: number; image: TextImage } | null = null;

        const show = (left: number, top: number, width: number, height: number) => {
            const { top: first, bottom: last } = scroller.getBoundingClientRect();
            mark.hidden = top < first || top > last;
            Object.assign(mark.style, { left: `${left}px`, top: `${top}px`, width: `${width}px`, height: `${height}px` });
        };
        const inSentence = (e: MouseEvent) => {
            const found = view.posAtCoords({ left: e.clientX, top: e.clientY });
            const $at = found && view.state.doc.resolve(found.pos);
            const index = $at?.index() ?? 0;
            if (!$at?.parent.inlineContent || !$at.parent.canReplaceWith(index, index, this.node.type)) return null;
            const caret = view.coordsAtPos($at.pos);
            show(caret.left - 1, caret.top, 2, caret.bottom - caret.top);
            return { pos: $at.pos, image: this.image };
        };
        const betweenBlocks = (e: MouseEvent) => {
            const origin = view.dom.getBoundingClientRect().top;
            const y = e.clientY - origin;
            const middle = (rect.left + rect.right) / 2 + e.clientX - start.clientX;
            const image = this.alignedAt((middle - room.left) / room.width);
            const gap: Gap = layout === "wrap" ? gapOfBlock(gaps, y) : nearestGap(gaps, y);
            const width = layout === "page" ? 1 : image.width;
            show(
                room.left + alignedX(width, image.align ?? "center") * room.width,
                origin + (layout === "wrap" ? gap.top : gap.middle) - 1,
                width * room.width,
                3,
            );
            if (layout !== "wrap") return { pos: gap.before, image };
            const pos = this.getPos() ?? gap.own;
            return { pos: isInGap(gap, pos) ? pos : gap.own, image };
        };

        trackMouse(start, {
            scroller,
            move: (e) => {
                if (!ghost.isConnected) document.body.append(ghost, mark);
                this.dom.classList.add("moving");
                ghost.style.transform = `translate(${e.clientX + 12}px, ${e.clientY + 12}px)`;
                target = inline ? inSentence(e) : betweenBlocks(e);
                if (!target) mark.hidden = true;
            },
            end: (done) => {
                ghost.remove();
                mark.remove();
                this.dom.classList.remove("moving");
                const pos = this.getPos();
                if (!done || !target || pos === undefined) return;
                const stays = target.pos === pos || target.pos === pos + 1;
                if (stays && target.image === this.image) return;
                view.dispatch(movePicture(view.state, pos, target.pos, target.image));
            },
        });
    }

    /** The picture at the side of the text where its middle is. */
    private alignedAt(middle: number): TextImage {
        const { image, layout } = this;
        if (layout === "page") return image;
        const away = (align: ImageAlign) => Math.abs(alignedX(image.width, align) + image.width / 2 - middle);
        const now = image.align ?? "center";
        let best = now;
        for (const align of ["left", "center", "right"] as const) {
            if (align === "center" && layout === "wrap") continue;
            if (away(align) < away(best) - 0.02) best = align;
        }
        return best === now ? image : { ...image, align: best };
    }
}
