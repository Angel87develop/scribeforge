/// The printed book: its design and its pages.
///
/// Mirrors `src-tauri/src/commands/book.rs` and `src-tauri/src/compile/pdf/view.rs`.

import { invoke } from "@tauri-apps/api/core";
import type { CompileSettings } from "./compile";

export interface BookDto {
    /** The design that its pages have now. */
    settings: CompileSettings;
    /** It has one of its own, instead of following the writing format. */
    own: boolean;
    /** Empty when they are the name of the project and its author. */
    title: string;
    author: string;
}

/** The pages as they would be printed. Everything is in points, from the top
 *  left of the page. */
export interface BookPages {
    width: number;
    height: number;
    /** The odd pages are on the right and the even ones on the left. */
    facing: boolean;
    fonts: { family: string; bold: boolean; italic: boolean }[];
    pages: BookPage[];
    starts: BookStart[];
    words: number;
}

export interface BookPage {
    /** The number written on it. */
    number: number | null;
    lines: BookLine[];
    shapes?: BookShape[];
    parts: BookPart[];
}

export interface BookLine {
    x: number;
    /** Where the letters rest. */
    y: number;
    size: number;
    /** What each space has besides its width. */
    spread?: number;
    /** The place of the font in `fonts`, and the text. */
    runs: [number, string][];
}

export interface BookShape {
    /** SVG commands. */
    path: string;
    /** From 0, black, to 1. */
    grey: number;
    /** The width of the line; a filled shape has none. */
    line?: number;
    round: boolean;
    even_odd: boolean;
    clip?: string;
}

/** A paragraph of the project on a page, or the part of it that fits there. */
export interface BookPart {
    doc: string;
    /** The block of the document; its title when there is none. */
    block: number | null;
    top: number;
    height: number;
    /** How much of the paragraph is before this part and at its end, from 0
     *  to 1. */
    from: number;
    to: number;
}

/** A folder or a document, and the page where it begins (from 0). */
export interface BookStart {
    doc: string;
    title: string;
    level: number;
    chapter: boolean;
    page: number;
}

export const bookApi = {
    getBook: (): Promise<BookDto> => invoke("get_book"),
    /** Null settings: follow the writing format again. */
    saveBook: (settings: CompileSettings | null, title: string, author: string): Promise<void> => invoke("save_book", { settings, title, author }),
    layOutBook: (): Promise<BookPages> => invoke("lay_out_book"),
    /** The fonts of this computer that a PDF can carry. */
    listFonts: (): Promise<string[]> => invoke("list_fonts"),
};
