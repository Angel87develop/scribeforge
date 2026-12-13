/// Pictures in the editor: on a line of their own, with the text beside them,
/// over or under it, as large as the page, or inside a sentence.
///
/// This is the editor extension: the nodes of the document, the keyboard and
/// the clipboard. How a picture is drawn and dragged is in `TextImageView.ts`,
/// the changes to the document in `textImageCommands.ts`, and the panel that
/// opens on selecting one in `src/features/Text Images/`.

import { Extension, Node } from "@tiptap/core";
import type { Node as PmNode, Slice } from "@tiptap/pm/model";
import { Plugin, Selection, TextSelection, type EditorState } from "@tiptap/pm/state";
import type { EditorView } from "@tiptap/pm/view";
import type { TextImage } from "../../shared/ipc";
import { imageType } from "../Image Attachment/lib/imageFiles";
import { loadedTextImage } from "../Text Images/lib/imageStore";
import {
    imageOf,
    INLINE_PICTURE,
    insertPicture,
    isFloating,
    joinPastPictures,
    leavePicture,
    PICTURE,
    selectedPicture,
} from "./textImageCommands";
import { picturesOnTheLines } from "./textImageLines";
import { pictureBehind, PictureView } from "./TextImageView";

/** Pictures only go between the blocks of the document, never inside a list
 *  or a quote. */
export const SfDocument = Node.create({
    name: "doc",
    topNode: true,
    content: "(block | picture)+",
});

/** Both kinds only differ in where they can be. `tag` is the attribute that
 *  tells them apart in the clipboard. */
function pictureNode(name: string, tag: string, place: { group: string; inline: boolean }) {
    return Node.create({
        name,
        ...place,
        atom: true,
        selectable: true,

        addAttributes() {
            return {
                image: {
                    default: null,
                    parseHTML: (element) => copiedImage(element, tag),
                    renderHTML: ({ image }) => ({
                        [tag]: JSON.stringify(image),
                        src: loadedTextImage((image as TextImage).id) ?? "",
                    }),
                },
            };
        },

        parseHTML() {
            return [{ tag: `img[${tag}]`, getAttrs: (element) => (copiedImage(element as HTMLElement, tag) ? null : false) }];
        },

        renderHTML({ HTMLAttributes }) {
            return ["img", HTMLAttributes];
        },

        renderText() {
            return "";
        },

        addNodeView() {
            return ({ node, editor, getPos }) => new PictureView(node, editor, getPos as () => number | undefined);
        },
    });
}

/** The picture an element was copied from, when it is of the open project. */
function copiedImage(element: HTMLElement, tag: string): TextImage | null {
    try {
        const image = JSON.parse(element.getAttribute(tag) ?? "null") as TextImage | null;
        return image && loadedTextImage(image.id) ? image : null;
    } catch {
        return null;
    }
}

export const SfPicture = pictureNode(PICTURE, "data-picture", { group: "picture", inline: false });
export const SfInlinePicture = pictureNode(INLINE_PICTURE, "data-inline-picture", { group: "inline", inline: true });

interface Options {
    /** Add image files where the caret is. */
    addFiles: (files: File[]) => void;
}

export const SfPictureEditing = Extension.create<Options>({
    name: "sfPictureEditing",

    addOptions() {
        return { addFiles: () => undefined };
    },

    addProseMirrorPlugins() {
        const { addFiles } = this.options;
        return [
            new Plugin({
                props: {
                    handleKeyDown,
                    handleTextInput(view, _from, _to, text) {
                        if (!leaveSelected(view)) return false;
                        view.dispatch(view.state.tr.insertText(text));
                        return true;
                    },
                    handlePaste(view, event, slice) {
                        leaveSelected(view);
                        const files = imageFiles(event.clipboardData);
                        if (files.length && !event.clipboardData?.getData("text/plain")) {
                            addFiles(files);
                            return true;
                        }
                        const picture = onlyPicture(slice);
                        if (!picture) return false;
                        view.dispatch(insertPicture(view.state, picture));
                        return true;
                    },
                    handleDrop(view, event) {
                        const files = imageFiles(event.dataTransfer);
                        if (!files.length) return false;
                        const at = view.posAtCoords({ left: event.clientX, top: event.clientY });
                        if (at) {
                            const $at = view.state.doc.resolve(at.pos);
                            view.dispatch(view.state.tr.setSelection(Selection.near($at)));
                        }
                        view.focus();
                        addFiles(files);
                        return true;
                    },
                    handleDOMEvents: {
                        // A picture under the text is taken where there are no
                        // letters, or anywhere with Alt.
                        mousedown(view, event) {
                            if (event.button !== 0 || event.shiftKey || !view.editable) return false;
                            const picture = pictureBehind(view, event.clientX, event.clientY);
                            if (!picture || (!event.altKey && isOnLetters(event.clientX, event.clientY))) return false;
                            picture.grab(event);
                            return true;
                        },
                    },
                },
            }),
            picturesOnTheLines(),
        ];
    },
});

function imageFiles(data: DataTransfer | null): File[] {
    return [...(data?.files ?? [])].filter((file) => imageType(file));
}

/** The picture copied, when it is all there is. */
function onlyPicture({ content }: Slice): TextImage | null {
    const node = content.childCount === 1 ? content.firstChild : null;
    return node?.type.name === PICTURE ? imageOf(node) : null;
}

/** With a picture selected, go on in the text after it. */
function leaveSelected(view: EditorView): boolean {
    const picture = selectedPicture(view.state);
    if (!picture) return false;
    view.dispatch(leavePicture(view.state.tr, picture.pos + 1));
    return true;
}

/** Whether there is text at a point of the screen, not just the space at the
 *  end of a line. */
function isOnLetters(x: number, y: number): boolean {
    const caret = document.caretRangeFromPoint(x, y);
    const text = caret?.startContainer;
    if (!caret || !(text instanceof Text)) return false;
    const range = document.createRange();
    const from = Math.max(0, caret.startOffset - 1);
    range.setStart(text, from);
    range.setEnd(text, Math.min(text.length, from + 2));
    const space = parseFloat(getComputedStyle(text.parentElement!).lineHeight) / 2 || 0;
    return [...range.getClientRects()].some(
        (r) => x >= r.left - 2 && x <= r.right + 2 && y >= r.top - space && y <= r.bottom + space,
    );
}

// ---------------------------------------------------------------------------
// Keyboard
// ---------------------------------------------------------------------------

function handleKeyDown(view: EditorView, event: KeyboardEvent): boolean {
    const { key } = event;
    const picture = selectedPicture(view.state);
    if (picture) {
        if (key === "Escape") return leaveSelected(view);
        // Writing goes on after the picture instead of replacing it.
        const shortcut = (event.ctrlKey || event.metaKey) && !event.getModifierState("AltGraph");
        const writes = !shortcut && (key.length === 1 || key === "Dead" || key === "Process");
        if (writes) leaveSelected(view);
        else if (key === "Enter") {
            if (picture.layout === "inline") leaveSelected(view);
            // The text it belongs to, or an empty line that is already there.
            else if (isFloating(view.state.doc.nodeAt(picture.pos)) || isEmptyLine(view.state.doc.nodeAt(picture.pos + 1))) {
                return leaveSelected(view);
            }
        }
        return false;
    }
    if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return false;
    if (key === "Backspace" || key === "Delete") return erase(view, key === "Delete");
    if (key.startsWith("Arrow")) return passFloating(view, key);
    return false;
}

const isEmptyLine = (node: PmNode | null) => node?.type.name === "paragraph" && node.content.size === 0;

interface Neighbour {
    pos: number;
    node: PmNode;
}

/** The block after or before the one of the caret, not counting floating
 *  pictures. `passed` is whether there were any. */
function neighbour(state: EditorState, forward: boolean): { block: Neighbour | null; passed: boolean } {
    const { $head } = state.selection;
    let index = $head.index(0);
    let pos = $head.before(1);
    let passed = false;
    for (;;) {
        if (forward) pos += state.doc.child(index).nodeSize;
        index += forward ? 1 : -1;
        if (index < 0 || index >= state.doc.childCount) return { block: null, passed };
        const node = state.doc.child(index);
        if (!forward) pos -= node.nodeSize;
        if (!isFloating(node)) return { block: { pos, node }, passed };
        passed = true;
    }
}

/** Whether the caret is alone at an edge of a paragraph of the document. */
function isAtEdge({ selection }: EditorState, end: boolean): boolean {
    if (!(selection instanceof TextSelection) || !selection.empty || selection.$head.depth !== 1) return false;
    const { $head } = selection;
    return $head.parentOffset === (end ? $head.parent.content.size : 0);
}

/** Backspace at the start of a paragraph and Delete at its end. A picture on
 *  its own line is selected first, not deleted; the floating ones do not stand
 *  between two paragraphs. */
function erase(view: EditorView, forward: boolean): boolean {
    const { state } = view;
    if (!isAtEdge(state, forward)) return false;
    const { block, passed } = neighbour(state, forward);
    if (!passed && block?.node.type.name !== PICTURE) return false;

    const here = state.selection.$head.before(1);
    if (block?.node.isTextblock) {
        const [upper, lower] = forward ? [here, block.pos] : [block.pos, here];
        const top = (pos: number) => (view.nodeDOM(pos) as HTMLElement).getBoundingClientRect().top;
        const tr = joinPastPictures(state, upper, lower, (top(lower) - top(upper)) / view.dom.clientWidth);
        if (tr) view.dispatch(tr);
        return !!tr;
    }
    // There is nothing to join: stop at the picture next to the caret.
    const next = Selection.findFrom(state.doc.resolve(forward ? state.selection.$head.after(1) : here), forward ? 1 : -1);
    if (next) view.dispatch(state.tr.setSelection(next).scrollIntoView());
    return true;
}

/** The arrows go from one paragraph to the next one past the floating
 *  pictures between them. */
function passFloating(view: EditorView, key: string): boolean {
    const { state } = view;
    const { selection } = state;
    if (!(selection instanceof TextSelection) || !selection.empty || selection.$head.depth !== 1) return false;
    const forward = key === "ArrowDown" || key === "ArrowRight";
    const vertical = key === "ArrowDown" || key === "ArrowUp";
    const direction = key.slice(5).toLowerCase() as "up" | "down" | "left" | "right";
    const { block, passed } = neighbour(state, forward);
    if (!passed || !block || !view.endOfTextblock(direction)) return false;

    const edge = forward ? block.pos : block.pos + block.node.nodeSize;
    const next = Selection.findFrom(state.doc.resolve(edge), forward ? 1 : -1);
    if (!next) return false;
    let target = next;
    if (vertical && next instanceof TextSelection) {
        // The same distance from the side, in the nearest line.
        const line = view.coordsAtPos(next.head);
        const found = view.posAtCoords({ left: view.coordsAtPos(selection.head).left, top: (line.top + line.bottom) / 2 });
        if (found && found.pos > block.pos && found.pos < block.pos + block.node.nodeSize) {
            target = Selection.near(state.doc.resolve(found.pos));
        }
    }
    view.dispatch(state.tr.setSelection(target).scrollIntoView());
    return true;
}
