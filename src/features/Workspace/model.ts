/// Workspace constants and document-kind helpers shared by the workspace
/// hooks and components.

export { defaultParentId, isFolderKind, isRootKind } from "../Binder/binderTree";

export const BINDER_KEY = "sf.binder.width";
export const INSPECTOR_KEY = "sf.inspector.width";
export const INSPECTOR_OPEN_KEY = "sf.inspector.open";
export const BINDER_OPEN_KEY = "sf.binder.open";
/** The page of the book beside the text. */
export const BOOK_KEY = "sf.book.width";
export const BOOK_OPEN_KEY = "sf.book.open";

export const BINDER_DEFAULT_WIDTH = 240;
export const INSPECTOR_DEFAULT_WIDTH = 300;
export const BOOK_DEFAULT_WIDTH = 380;
export const PANEL_MIN_WIDTH = 160;
export const PANEL_MAX_WIDTH = 900;
export const EDITOR_MIN_WIDTH = 320;
/** What the text keeps when the page opens beside it. */
export const BOOK_EDITOR_WIDTH = 460;
/** How often to look for versions saved on another computer. */
export const SYNC_POLL_MS = 10_000;

/** A saved panel width, or the default when missing or out of range. */
export function loadWidth(key: string, def: number): number {
    const v = localStorage.getItem(key);
    if (!v) return def;
    const n = parseInt(v, 10);
    return Number.isFinite(n) && n >= PANEL_MIN_WIDTH && n <= PANEL_MAX_WIDTH ? n : def;
}
