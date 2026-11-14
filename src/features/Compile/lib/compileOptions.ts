/// The fixed choices of the compile dialog, and the last settings remembered
/// on this computer.

import type { CompileFormat, CompileSettings } from "../../../shared/ipc";

export const LAST_KEY = "sf.compile.last";
/** Mirrors `format_profiles::COMPILE_PRESET_ID` in Rust. */
export const WRITING_FORMAT_PRESET = "writing_format";

export const FORMATS: { id: CompileFormat; label: string; paged: boolean }[] = [
    { id: "pdf", label: "PDF", paged: true },
    { id: "docx", label: "Word (DOCX)", paged: true },
    { id: "epub", label: "EPUB", paged: false },
    { id: "html", label: "HTML", paged: false },
    { id: "markdown", label: "Markdown", paged: false },
    { id: "txt", label: "Plain text", paged: false },
];

export const FONTS = ["Courier New", "Times New Roman", "Georgia", "Garamond", "Arial", "Helvetica"];

export interface Saved {
    format: CompileFormat;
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
