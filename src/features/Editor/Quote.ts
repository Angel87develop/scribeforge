/// Quotes in the editor: paragraphs set apart from the text, in one of the
/// styles of `src/features/Quotes`.
///
/// The node keeps the name Tiptap gives to a block quote. It stands for the
/// `block_quote` block of the Rust model, which only knows paragraphs. The
/// Insert menu makes, changes and removes them.

import { mergeAttributes, Node } from "@tiptap/core";
import { Fragment, type Node as PmNode } from "@tiptap/pm/model";
import { TextSelection, type EditorState, type Transaction } from "@tiptap/pm/state";
import { liftTarget } from "@tiptap/pm/transform";
import { artwork } from "../../shared/ui/artwork";
import { findQuoteStyle } from "../Quotes/styles";

export const QUOTE = "blockquote";

export const SfQuote = Node.create({
    name: QUOTE,
    group: "block",
    content: "paragraph+",
    defining: true,

    addAttributes() {
        return {
            /** Id of the style; empty or unknown for the first. */
            design: {
                default: "",
                parseHTML: (element) => element.getAttribute("data-quote") ?? "",
                renderHTML: ({ design }) => ({
                    class: `quote quote-${findQuoteStyle(design).id}`,
                    ...(design ? { "data-quote": design } : {}),
                }),
            },
        };
    },

    parseHTML() {
        return [
            {
                tag: "blockquote",
                contentElement: (dom) => (dom as HTMLElement).querySelector<HTMLElement>(".quote-text") ?? (dom as HTMLElement),
            },
        ];
    },

    renderHTML({ node, HTMLAttributes }) {
        const mark = document.createElement("span");
        mark.className = "quote-mark";
        mark.contentEditable = "false";
        mark.innerHTML = artwork(findQuoteStyle(node.attrs.design).mark);
        return ["blockquote", mergeAttributes(HTMLAttributes), mark, ["div", { class: "quote-text" }, 0]];
    },
});

interface Block {
    node: PmNode;
    pos: number;
}

/** The quotes that the caret or the selection touches. */
function selectedQuotes(state: EditorState): Block[] {
    const out: Block[] = [];
    state.doc.nodesBetween(state.selection.from, state.selection.to, (node, pos) => {
        if (node.type.name === QUOTE) out.push({ node, pos });
        return !node.isTextblock;
    });
    return out;
}

/** Id of the style of the quote at the caret, or null outside quotes. */
export function quoteStyleAt(state: EditorState): string | null {
    const [first] = selectedQuotes(state);
    return first ? findQuoteStyle(first.node.attrs.design).id : null;
}

/** The blocks of the document that the selection touches. */
function selectedBlocks(state: EditorState): Block[] {
    const { from, to } = state.selection;
    const out: Block[] = [];
    state.doc.forEach((node, pos) => {
        if (pos < to && pos + node.nodeSize > from) out.push({ node, pos });
    });
    return out;
}

/** A paragraph of the quote to be, and where its text is now. */
interface Line {
    from: number;
    content: Fragment;
}

/** The text of a block, one entry for each paragraph it becomes. */
function linesOf({ node: block, pos }: Block): Line[] {
    const out: Line[] = [];
    const add = (node: PmNode, start: number) => {
        if (!node.type.spec.code) {
            out.push({ from: start, content: node.content });
            return;
        }
        let from = 0;
        for (const text of node.textContent.split("\n")) {
            out.push({ from: start + from, content: node.content.cut(from, from + text.length) });
            from += text.length + 1;
        }
    };
    if (block.isTextblock) {
        add(block, pos + 1);
    } else {
        block.descendants((node, offset) => {
            if (node.isTextblock) add(node, pos + 1 + offset + 1);
            return !node.isTextblock;
        });
    }
    return out;
}

/** Set the selected paragraphs as a quote in this style. When all the
 *  selection is in quotes already, only their style changes. Scene breaks and
 *  pictures stay where they are, between two quotes. */
export function applyQuote(state: EditorState, design: string): Transaction {
    const { schema, tr, selection } = state;
    const { paragraph } = schema.nodes;
    const quote = schema.nodes[QUOTE];
    const blocks = selectedBlocks(state);

    const written = blocks.filter(({ node }) => !node.isLeaf);
    if (written.length > 0 && written.every(({ node }) => node.type === quote)) {
        for (const { pos } of written) tr.setNodeAttribute(pos, "design", design);
        return tr.scrollIntoView();
    }

    const lines: Line[] = [];
    const out: PmNode[] = [];
    let paragraphs: PmNode[] = [];
    const finish = () => {
        if (paragraphs.length) out.push(quote.create({ design }, paragraphs));
        paragraphs = [];
    };
    for (const block of blocks) {
        if (block.node.isLeaf) {
            finish();
            out.push(block.node);
            continue;
        }
        for (const line of linesOf(block)) {
            lines.push(line);
            paragraphs.push(paragraph.create(null, line.content));
        }
    }
    finish();

    let start = blocks.length ? blocks[0].pos : selection.to;
    const end = blocks.reduce((at, { node }) => at + node.nodeSize, start);
    if (lines.length === 0) {
        // Only a scene break or a picture, or the space between two blocks: a
        // new quote goes after it.
        start = end;
        lines.push({ from: start, content: Fragment.empty });
        out.splice(0, out.length, quote.create({ design }, paragraph.create()));
    }
    // There is always somewhere to go on writing after the quote.
    if (end === state.doc.content.size && out[out.length - 1].type === quote) out.push(paragraph.create());
    tr.replaceWith(start, end, out);

    // The caret stays at the same letter of the same paragraph.
    const starts: number[] = [];
    tr.doc.nodesBetween(start, start + Fragment.from(out).size, (node, pos) => {
        if (node.isTextblock) starts.push(pos + 1);
        return !node.isTextblock;
    });
    const move = (pos: number) => {
        let i = 0;
        while (i + 1 < lines.length && lines[i + 1].from <= pos) i++;
        return starts[i] + Math.min(Math.max(pos - lines[i].from, 0), lines[i].content.size);
    };
    return tr.setSelection(TextSelection.create(tr.doc, move(selection.anchor), move(selection.head))).scrollIntoView();
}

/** Turn the selected quotes back into paragraphs. Null when there are none. */
export function removeQuote(state: EditorState): Transaction | null {
    const { tr } = state;
    const quotes = selectedQuotes(state);
    // Backwards, so the positions of the ones before stay valid.
    for (const { node, pos } of quotes.reverse()) {
        // The alignment chosen for the quote goes with its paragraphs.
        node.forEach((_, offset) => tr.setNodeAttribute(pos + 1 + offset, "textAlign", node.attrs.textAlign ?? null));
        const range = tr.doc.resolve(pos + 2).blockRange(tr.doc.resolve(pos + node.nodeSize - 2));
        const target = range && liftTarget(range);
        if (range && target !== null) tr.lift(range, target);
    }
    return quotes.length ? tr.scrollIntoView() : null;
}
