/// Compile and export.
///
/// Mirrors `src-tauri/src/commands/compile.rs`.

import { invoke } from "@tauri-apps/api/core";
import type { BuiltinFormatProfile } from "./preferences";

export type CompileFormat = "txt" | "markdown" | "html" | "docx" | "pdf" | "epub";

/** Mirrors `compile::PAGE_SIZES` in Rust. */
export type PageSize = "letter" | "a4" | "a5" | "17x24cm" | "15x23cm" | "13x21cm" | "6x9in" | "5.5x8.5in" | "5x8in";

/** Mirrors `compile::CompileSettings` in Rust. */
export interface CompileSettings {
    preset: string;
    font_family: string;
    font_size: number;
    line_spacing: number;
    /** Inches; 0 = no indent. */
    first_line_indent: number;
    /** Points after each paragraph. */
    paragraph_spacing: number;
    /** Points before each body paragraph. */
    paragraph_spacing_before: number;
    alignment: "left" | "justify";
    folder_titles: boolean;
    document_titles: boolean;
    uppercase_titles: boolean;
    /** Points; 0 = derived from the body size. */
    chapter_title_size: number;
    separator: string;
    page_break_before_chapters: boolean;
    title_page: boolean;
    keep_formatting: boolean;
    /** Draw scene breaks with their designs; otherwise the separator text. */
    scene_break_designs: boolean;
    /** Draw quotes in their styles; otherwise indented italics. */
    quote_designs: boolean;
    page_size: PageSize;
    /** Inches. */
    margin: number;
    /** Inches. With facing pages, the inner one. */
    margin_left: number;
    /** Printed on both sides: the inner margin changes sides on each page. */
    facing_pages: boolean;
    /** With facing pages, every chapter begins on the right (PDF). */
    chapters_on_right: boolean;
    /** The fonts go in the PDF. */
    embed_fonts: boolean;
    /** Cut words at the end of justified lines. The PDF only knows Spanish. */
    hyphenate: boolean;
    page_numbers: boolean;
    /** Running header on PDF and DOCX; empty = none. */
    header_text: string;
    language: string;
}

export interface CompilePreset {
    id: string;
    label: string;
    description: string;
    settings: CompileSettings;
}

export interface CompileRequest {
    format: CompileFormat;
    settings: CompileSettings;
    /** Selected binder ids; empty compiles the whole Manuscript. */
    include: string[];
    title?: string | null;
    author?: string | null;
}

export const compileApi = {
    listCompilePresets: (): Promise<CompilePreset[]> => invoke("list_compile_presets"),
    /** Opens a native save dialog; resolves to the written path or null. */
    compileProject: (request: CompileRequest): Promise<string | null> =>
        invoke("compile_project", { request }),
    compilePreview: (request: CompileRequest): Promise<string> =>
        invoke("compile_preview", { request }),
    listFormatProfiles: (): Promise<BuiltinFormatProfile[]> => invoke("list_format_profiles"),
};
