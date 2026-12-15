/// The fixed choices of the compile dialog, and the last settings remembered
/// on this computer.

import type { CompileFormat, CompileSettings, PageSize } from "../../../shared/ipc";

export const LAST_KEY = "sf.compile.last";
/** Mirrors `format_profiles::COMPILE_PRESET_ID` in Rust. */
export const WRITING_FORMAT_PRESET = "writing_format";
/** Mirrors `book::COMPILE_PRESET_ID` in Rust. */
export const BOOK_PRESET = "book";

export const FORMATS: { id: CompileFormat; label: string; paged: boolean }[] = [
    { id: "pdf", label: "PDF", paged: true },
    { id: "docx", label: "Word (DOCX)", paged: true },
    { id: "epub", label: "EPUB", paged: false },
    { id: "html", label: "HTML", paged: false },
    { id: "markdown", label: "Markdown", paged: false },
    { id: "txt", label: "Plain text", paged: false },
];

/** Mirrors `compile::PAGE_SIZES` in Rust. */
export const PAGE_SIZES: { id: PageSize; label: string }[] = [
    { id: "a4", label: "A4 (21 × 29.7 cm)" },
    { id: "a5", label: "A5 (14.8 × 21 cm)" },
    { id: "17x24cm", label: "17 × 24 cm" },
    { id: "15x23cm", label: "15 × 23 cm" },
    { id: "13x21cm", label: "13 × 21 cm" },
    { id: "6x9in", label: "6 × 9 in (15.2 × 22.9 cm)" },
    { id: "5.5x8.5in", label: "5.5 × 8.5 in (14 × 21.6 cm)" },
    { id: "5x8in", label: "5 × 8 in (12.7 × 20.3 cm)" },
    { id: "letter", label: "US Letter (21.6 × 27.9 cm)" },
];

/** Until the ones of this computer are read. */
export const FONTS = ["Courier New", "Times New Roman", "Georgia", "Garamond", "Arial", "Helvetica"];

export interface Saved {
    format: CompileFormat;
    /** The one that was chosen; older versions only kept it in the settings. */
    preset?: string;
    settings: CompileSettings;
}

export function loadSaved(): Saved | null {
    try {
        const raw = localStorage.getItem(LAST_KEY);
        return raw ? (JSON.parse(raw) as Saved) : null;
    } catch {
        return null;
    }
}
