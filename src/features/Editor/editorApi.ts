/// The imperative API the toolbar, the paragraph dialog and the workspace use
/// to act on an open editor (bold, styles, comments, joining broken lines...).

import type { Editor } from "@tiptap/core";
import type { CommentDto, ParaAttrs } from "../../shared/ipc";
import { computeFormatState } from "./formatState";
import { applyQuote, QUOTE, quoteStyleAt, removeQuote } from "./Quote";
import { insertSceneBreak } from "./SceneBreak";
import { alignPicture, selectedPicture } from "./textImageCommands";
import { goToPlace, placeOf, type TextPlace } from "./textPlace";
import { looksHardWrapped, looksLikeLine, wrapJoins, endsInSplitWord } from "./LineJoin";

export interface EditorApi {
    /** Where the caret is. */
    getPlace: () => TextPlace | null;
    /** Put the caret there, on screen. False when it is not in this editor. */
    goToPlace: (place: TextPlace) => boolean;
    setBold: () => void;
    setItalic: () => void;
    setUnderline: () => void;
    setStrike: () => void;
    setCode: () => void;
    setAlign: (a: "left" | "center" | "right" | "justify") => void;
    setFontFamily: (family: string) => void;
    setFontSize: (pt: number) => void;
    setColor: (hex: string) => void;
    unsetColor: () => void;
    setHighlight: (hex: string) => void;
    unsetHighlight: () => void;
    toggleBulletList: () => void;
    toggleOrderedList: () => void;
    /** Interpret a block-style id: heading_1, code_block, verse… */
    applyBlockStyle: (id: string) => void;
    /** Interpret a character-style id: emphasis, strong, code, highlight… */
    applyCharacterStyle: (id: string) => void;
    applyParagraphAttrs: (attrs: ParaAttrs) => void;
    resetParagraphAttrs: () => void;
    getParagraphAttrs: () => ParaAttrs;
    /** Anchor a new margin comment to the selection; null when nothing is
     *  selected or the editor has no comment margin. */
    addComment: () => string | null;
    /** Join paragraphs that are really lines of text cut at a fixed width
     *  (pasted from a PDF), in the selection or the whole document. Returns
     *  how many line breaks were removed. */
    joinBrokenLines: () => number;
    /** Insert a scene break at the caret. False when the document cannot be
     *  edited here. */
    insertSceneBreak: (design: string) => boolean;
    /** Set the selected paragraphs as a quote, or change the style of the
     *  quote at the caret. False when the document cannot be edited here. */
    applyQuote: (style: string) => boolean;
    /** Turn the quote at the caret back into paragraphs. */
    removeQuote: () => void;
    /** Id of the style of the quote at the caret, null outside quotes. */
    getQuoteStyle: () => string | null;
    /** Choose image files and put them in the text. False when the document
     *  cannot be edited here. */
    insertImage: () => boolean;
    focus: () => void;
    flush: () => void;
}

export interface EditorApiDeps {
    documentId: string | undefined;
    /** Save the pending edits now. */
    flush: () => void;
    /** Whether the document has a comment margin. */
    commentsOn: () => boolean;
    /** The comments as the parent last passed them. */
    comments: () => CommentDto[] | undefined;
    /** Tell the parent the comments changed. */
    emitComments?: (comments: CommentDto[]) => void;
    setActiveComment: (id: string) => void;
    /** Ask for image files and insert them at the caret. */
    pickImages: () => void;
}

export function createEditorApi(editor: Editor, deps: EditorApiDeps): EditorApi {
    const { documentId } = deps;
    return {
        getPlace: () => (documentId && !editor.isDestroyed ? placeOf(editor, documentId) : null),
        goToPlace: (place) => {
            if (place.doc !== documentId || editor.isDestroyed) return false;
            goToPlace(editor, place);
            return true;
        },
        setBold: () => editor.chain().focus().toggleBold().run(),
        setItalic: () => editor.chain().focus().toggleItalic().run(),
        setUnderline: () => editor.chain().focus().toggleUnderline().run(),
        setStrike: () => editor.chain().focus().toggleStrike().run(),
        setCode: () => editor.chain().focus().toggleCode().run(),
        setAlign: (a) => {
            // The picture, when one is selected.
            const picture = selectedPicture(editor.state);
            const tr = picture && editor.isEditable && a !== "justify" ? alignPicture(editor.state, picture, a) : null;
            if (tr) editor.view.dispatch(tr);
            else editor.chain().focus().setTextAlign(a).run();
        },
        setFontFamily: (family) => {
            if (family) editor.chain().focus().setFontFamily(family).run();
            else editor.chain().focus().unsetFontFamily().run();
        },
        setFontSize: (pt) => editor.commands.setFontSize(pt),
        setColor: (hex) => editor.chain().focus().setColor(hex).run(),
        unsetColor: () => editor.chain().focus().unsetColor().run(),
        setHighlight: (hex) => editor.chain().focus().setHighlight({ color: hex }).run(),
        unsetHighlight: () => editor.chain().focus().unsetHighlight().run(),
        toggleBulletList: () => editor.chain().focus().toggleBulletList().run(),
        toggleOrderedList: () => editor.chain().focus().toggleOrderedList().run(),
        applyBlockStyle: (id) => applyBlockStyle(editor, id),
        applyCharacterStyle: (id) => applyCharacterStyle(editor, id),
        applyParagraphAttrs: (attrs) => applyParagraphAttrs(editor, attrs),
        resetParagraphAttrs: () => editor.commands.resetParagraphAttrs(),
        getParagraphAttrs: () => computeFormatState(editor).paragraphAttrs,
        addComment: () => addComment(editor, deps),
        joinBrokenLines: () => joinBrokenLines(editor),
        insertSceneBreak: (design) => {
            if (!editor.isEditable) return false;
            editor.view.dispatch(insertSceneBreak(editor.state, design));
            editor.commands.focus();
            return true;
        },
        applyQuote: (style) => {
            if (!editor.isEditable) return false;
            editor.view.dispatch(applyQuote(editor.state, style));
            editor.commands.focus();
            return true;
        },
        removeQuote: () => {
            const tr = editor.isEditable ? removeQuote(editor.state) : null;
            if (tr) editor.view.dispatch(tr);
            editor.commands.focus();
        },
        getQuoteStyle: () => quoteStyleAt(editor.state),
        insertImage: () => {
            if (!editor.isEditable) return false;
            deps.pickImages();
            return true;
        },
        focus: () => editor.commands.focus(),
        flush: deps.flush,
    };
}

function applyBlockStyle(editor: Editor, id: string) {
    // Leave a quote first, so every style below applies to a plain paragraph.
    if (editor.isActive(QUOTE)) {
        editor.chain().focus().lift(QUOTE).run();
    }
    if (id.startsWith("heading_")) {
        const level = Math.min(6, Math.max(1, parseInt(id.slice("heading_".length), 10) || 1)) as 1 | 2 | 3 | 4 | 5 | 6;
        editor.chain().focus().setHeading({ level }).run();
    } else if (id === "code_block") {
        editor.chain().focus().toggleCodeBlock().run();
    } else if (id === "" || id === "paragraph") {
        // "No Style": plain paragraph, cleared style attribute.
        editor.chain().focus().setParagraph().updateAttributes("paragraph", { style: null }).run();
    } else {
        // Named paragraph style (attribution, caption, verse…).
        editor.chain().focus().setParagraph().updateAttributes("paragraph", { style: id }).run();
    }
}

function applyCharacterStyle(editor: Editor, id: string) {
    switch (id) {
        case "emphasis":
            editor.chain().focus().toggleItalic().run();
            break;
        case "strong":
            editor.chain().focus().toggleBold().run();
            break;
        case "code":
            editor.chain().focus().toggleCode().run();
            break;
        case "underline":
            editor.chain().focus().toggleUnderline().run();
            break;
        case "strikethrough":
            editor.chain().focus().toggleStrike().run();
            break;
        case "highlight":
            editor.chain().focus().toggleHighlight({ color: "#ffff00" }).run();
            break;
    }
}

function applyParagraphAttrs(editor: Editor, attrs: ParaAttrs) {
    const patch: Record<string, number | string | null> = {};
    if (attrs.line_height !== undefined) patch.lineHeight = attrs.line_height;
    if (attrs.space_before !== undefined) patch.spaceBefore = attrs.space_before;
    if (attrs.space_after !== undefined) patch.spaceAfter = attrs.space_after;
    if (attrs.indent_left !== undefined) patch.indentLeft = attrs.indent_left;
    if (attrs.indent_right !== undefined) patch.indentRight = attrs.indent_right;
    if (attrs.indent_first !== undefined) patch.indentFirst = attrs.indent_first;
    if (attrs.style !== undefined) patch.style = attrs.style;
    if (attrs.align !== undefined) {
        editor.chain().focus().setTextAlign(attrs.align as "left").run();
    }
    if (Object.keys(patch).length > 0) {
        editor.commands.updateParagraphAttrs(patch);
    }
}

function addComment(editor: Editor, deps: EditorApiDeps): string | null {
    const type = editor.schema.marks.comment;
    if (!editor.isEditable || !deps.commentsOn() || !type) return null;
    let { from, to } = editor.state.selection;
    if (from === to) {
        // A selection made a moment ago (double-click) may not have reached
        // the editor state yet; read the DOM's.
        const dom = window.getSelection();
        const view = editor.view;
        if (dom && !dom.isCollapsed && dom.anchorNode && dom.focusNode && view.dom.contains(dom.anchorNode)) {
            const a = view.posAtDOM(dom.anchorNode, dom.anchorOffset);
            const b = view.posAtDOM(dom.focusNode, dom.focusOffset);
            [from, to] = [Math.min(a, b), Math.max(a, b)];
        }
    }
    if (from === to) return null;
    const id = crypto.randomUUID();
    editor.view.dispatch(editor.state.tr.addMark(from, to, type.create({ id })));
    const now = new Date().toISOString();
    deps.emitComments?.([...(deps.comments() ?? []), { id, text: "", resolved: false, created_at: now, modified_at: now }]);
    deps.setActiveComment(id);
    return id;
}

/** Join paragraphs that are really lines of text cut at a fixed width. Runs
 *  of consecutive sibling paragraphs are candidates; a paragraph too long to
 *  be a single line is a real one and ends a run. */
function joinBrokenLines(editor: Editor): number {
    if (!editor.isEditable) return 0;
    const { state } = editor;
    const { from, to, empty } = state.selection;
    type Para = { pos: number; text: string; parent: unknown; index: number };
    const runs: Para[][] = [];
    let run: Para[] = [];
    state.doc.nodesBetween(empty ? 0 : from, empty ? state.doc.content.size : to, (node, pos, parent, index) => {
        if (node.type.name !== "paragraph") return true;
        const p = { pos, text: node.textContent, parent, index };
        const prev = run[run.length - 1];
        const continues = prev && prev.parent === parent && prev.index + 1 === index;
        if (!continues || !looksLikeLine(p.text)) {
            if (run.length > 1) runs.push(run);
            run = [];
        }
        if (looksLikeLine(p.text)) run.push(p);
        return false;
    });
    if (run.length > 1) runs.push(run);

    const tr = state.tr;
    let joined = 0;
    // Work backwards so earlier positions stay valid.
    for (const r of runs.reverse()) {
        const lines = r.map((p) => p.text);
        if (!looksHardWrapped(lines)) continue;
        const joins = wrapJoins(lines);
        for (let i = r.length - 2; i >= 0; i--) {
            if (!joins[i]) continue;
            const a = tr.doc.nodeAt(r[i].pos);
            if (!a) continue;
            const textEnd = r[i].pos + 1 + a.content.size;
            tr.join(r[i].pos + a.nodeSize);
            if (endsInSplitWord(r[i].text, r[i + 1].text)) {
                tr.delete(textEnd - 1, textEnd);
            } else if (!/\s$/.test(r[i].text) && !/^\s/.test(r[i + 1].text)) {
                tr.insertText(" ", textEnd);
            }
            joined++;
        }
    }
    if (joined > 0) editor.view.dispatch(tr.scrollIntoView());
    return joined;
}
