/// The formatting state at the cursor, which the toolbar reads. Computed from
/// editor events, never by polling the document.

import type { Editor } from "@tiptap/core";
import type { ParaAttrs } from "../../shared/ipc";
import { QUOTE } from "./Quote";
import { selectedPicture } from "./textImageCommands";

export interface FormatState {
    bold: boolean;
    italic: boolean;
    underline: boolean;
    strike: boolean;
    code: boolean;
    align: "left" | "center" | "right" | "justify";
    fontFamily: string | null;
    fontSize: number | null;
    color: string | null;
    highlight: string | null;
    /** Named paragraph style (data-para-style), null when none. */
    paragraphStyle: string | null;
    /** Active block type: "paragraph" | "heading" | "blockquote" | "codeBlock" | null. */
    blockType: string | null;
    headingLevel: number | null;
    /** Paragraph attributes of the block at the cursor. */
    paragraphAttrs: ParaAttrs;
}

export function emptyFormatState(): FormatState {
    return {
        bold: false,
        italic: false,
        underline: false,
        strike: false,
        code: false,
        align: "left",
        fontFamily: null,
        fontSize: null,
        color: null,
        highlight: null,
        paragraphStyle: null,
        blockType: null,
        headingLevel: null,
        paragraphAttrs: {},
    };
}

/** The value the paragraph-style dropdown should show for this state. */
export function blockStyleValue(f: FormatState | null): string {
    if (!f) return "";
    if (f.blockType === "heading" && f.headingLevel) return `heading_${f.headingLevel}`;
    if (f.blockType === "blockquote") return "quote";
    if (f.blockType === "codeBlock") return "code_block";
    if (f.paragraphStyle) return f.paragraphStyle;
    return "";
}

export function computeFormatState(editor: Editor): FormatState {
    const s = emptyFormatState();
    s.bold = editor.isActive("bold");
    s.italic = editor.isActive("italic");
    s.underline = editor.isActive("underline");
    s.strike = editor.isActive("strike");
    s.code = editor.isActive("code");
    s.align = editor.isActive({ textAlign: "center" })
        ? "center"
        : editor.isActive({ textAlign: "right" })
            ? "right"
            : editor.isActive({ textAlign: "justify" })
                ? "justify"
                : // Quotes are centred unless they say otherwise.
                  editor.isActive(QUOTE) && !editor.isActive({ textAlign: "left" })
                  ? "center"
                  : "left";
    const picture = selectedPicture(editor.state);
    if (picture?.layout === "line") s.align = picture.image.align ?? "center";
    if (picture?.layout === "wrap") s.align = picture.image.align ?? "left";

    // FontFamily / FontSize / Color all live on the textStyle mark.
    const ts = editor.getAttributes("textStyle");
    if (typeof ts.fontFamily === "string" && ts.fontFamily) s.fontFamily = ts.fontFamily;
    if (typeof ts.pt === "number" && ts.pt) s.fontSize = ts.pt;
    if (typeof ts.color === "string" && ts.color) s.color = ts.color;

    const hi = editor.getAttributes("highlight");
    if (typeof hi.color === "string" && hi.color) s.highlight = hi.color;

    // Block type & paragraph attributes.
    const pa = editor.getAttributes("paragraph");
    const ha = editor.getAttributes("heading");
    const attrs: Record<string, unknown> = { ...pa, ...ha };
    if (editor.isActive("heading")) {
        s.blockType = "heading";
        s.headingLevel = typeof attrs.level === "number" ? attrs.level : null;
    } else if (editor.isActive(QUOTE)) {
        s.blockType = "blockquote";
    } else if (editor.isActive("codeBlock")) {
        s.blockType = "codeBlock";
    } else if (editor.isActive("paragraph")) {
        s.blockType = "paragraph";
    }
    if (typeof attrs.style === "string" && attrs.style) s.paragraphStyle = attrs.style;

    const para: ParaAttrs = {};
    const num = (v: unknown): number | undefined => (typeof v === "number" && Number.isFinite(v) ? v : undefined);
    if (num(attrs.lineHeight) !== undefined) para.line_height = num(attrs.lineHeight);
    if (num(attrs.spaceBefore) !== undefined) para.space_before = num(attrs.spaceBefore);
    if (num(attrs.spaceAfter) !== undefined) para.space_after = num(attrs.spaceAfter);
    if (num(attrs.indentLeft) !== undefined) para.indent_left = num(attrs.indentLeft);
    if (num(attrs.indentRight) !== undefined) para.indent_right = num(attrs.indentRight);
    if (num(attrs.indentFirst) !== undefined) para.indent_first = num(attrs.indentFirst);
    s.paragraphAttrs = para;
    return s;
}
