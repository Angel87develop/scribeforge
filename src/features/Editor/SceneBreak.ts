/// Scene breaks in the editor: the ornament between two scenes.
///
/// The node keeps the name Tiptap gives to a horizontal rule, which is what
/// documents had before there were designs. It stands for the `divider` block
/// of the Rust model and only lives at the top level of a document.
///
/// Ctrl+Alt+Enter inserts one with the design of the project. Clicking one
/// opens `SceneBreakPopover` (see `RichTextEditor`).

import { mergeAttributes, Node } from "@tiptap/core";
import type { Attrs } from "@tiptap/pm/model";
import { Selection, type EditorState, type Transaction } from "@tiptap/pm/state";
import { t } from "../../shared/i18n";
import { artwork } from "../../shared/ui/artwork";
import { findDesign } from "../Scene Breaks/designs";

export const SCENE_BREAK = "horizontalRule";

interface Options {
    /** The design the shortcut inserts. */
    design: () => string;
}

export const SfSceneBreak = Node.create<Options>({
    name: SCENE_BREAK,
    group: "block",

    addOptions() {
        return { design: () => "" };
    },

    addAttributes() {
        return {
            design: {
                default: "",
                parseHTML: (element) => element.getAttribute("data-design") ?? "",
                renderHTML: ({ design }) => (design ? { "data-design": design } : {}),
            },
        };
    },

    parseHTML() {
        return [{ tag: "hr" }];
    },

    renderHTML({ HTMLAttributes }) {
        return ["hr", mergeAttributes(HTMLAttributes)];
    },

    /** Copied as plain text. */
    renderText() {
        return "* * *";
    },

    addKeyboardShortcuts() {
        return {
            "Mod-Alt-Enter": ({ editor }) => {
                editor.view.dispatch(insertSceneBreak(editor.state, this.options.design()));
                return true;
            },
        };
    },

    addNodeView() {
        return ({ node, editor }) => {
            const dom = document.createElement("div");
            dom.className = "scene-break";
            dom.contentEditable = "false";
            if (editor.isEditable) dom.title = t("Click to change this scene break");
            const draw = (design: string) => {
                dom.innerHTML = artwork(findDesign(design));
            };
            draw(node.attrs.design);
            return {
                dom,
                update: (next) => {
                    if (next.type !== node.type) return false;
                    if (next.attrs.design !== node.attrs.design) draw(next.attrs.design);
                    node = next;
                    return true;
                },
                ignoreMutation: () => true,
            };
        };
    },
});

/** Put a break at the caret, splitting the paragraph it is in, and leave the
 *  caret at the start of the next scene. Selected text is kept: the break goes
 *  after it. */
export function insertSceneBreak(state: EditorState, design: string): Transaction {
    const { schema, tr } = state;
    const { $to } = state.selection;
    const { paragraph } = schema.nodes;
    const node = schema.nodes[SCENE_BREAK].create({ design });

    /** Where the break goes, between two blocks... */
    let at = $to.pos;
    /** ...or instead of them, up to here. */
    let end = at;
    /** Format of the paragraph it was inserted from, for the one after. */
    let attrs: Attrs | null = null;
    if ($to.depth > 0) {
        const block = $to.node(1);
        const plain = block.type === paragraph;
        if (plain) attrs = block.attrs;
        if (plain && block.content.size === 0) {
            at = $to.before(1);
            end = $to.after(1);
        } else if (plain && $to.parentOffset > 0 && $to.parentOffset < block.content.size) {
            tr.split($to.pos);
            at = end = $to.pos + 1;
        } else {
            // Headings, quotes, lists and code are not divided.
            const atStart = $to.depth === 1 && $to.parentOffset === 0;
            at = end = atStart ? $to.before(1) : $to.after(1);
        }
    }
    tr.replaceWith(at, end, node);

    const next = tr.doc.nodeAt(at + 1);
    if (!next || next.type === node.type) tr.insert(at + 1, paragraph.create(attrs));
    return leaveSceneBreak(tr, at + 1).scrollIntoView();
}

/** Change the design of the break at `pos` alone, or remove it when `design`
 *  is null. The caret goes after it, so typing does not replace it. */
export function changeSceneBreak(state: EditorState, pos: number, design: string | null): Transaction | null {
    if (state.doc.nodeAt(pos)?.type.name !== SCENE_BREAK) return null;
    const tr = state.tr;
    if (design === null) tr.delete(pos, pos + 1);
    else tr.setNodeAttribute(pos, "design", design);
    return leaveSceneBreak(tr, design === null ? pos : pos + 1);
}

/** Move the caret to the text that follows a break, or else to the text before
 *  it: on another break, typing would replace it. */
export function leaveSceneBreak(tr: Transaction, after: number): Transaction {
    const $after = tr.doc.resolve(Math.min(after, tr.doc.content.size));
    const text = Selection.findFrom($after, 1, true) ?? Selection.findFrom($after, -1, true);
    return text ? tr.setSelection(text) : tr;
}
