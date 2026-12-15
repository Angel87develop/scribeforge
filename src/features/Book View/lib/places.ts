/// From a place of the text to its page, and what each page is about.

import type { BookPages, BookPart, BookStart } from "../../../shared/ipc";
import type { TextPlace } from "../../Editor/textPlace";

/** The page where a place of the text is; null when it is not in the book. */
export function pageOf(book: BookPages, place: TextPlace): { page: number; part: BookPart | null } | null {
    let found: { page: number; part: BookPart } | null = null;
    for (let page = 0; page < book.pages.length; page++) {
        for (const part of book.pages[page].parts) {
            if (part.doc !== place.doc || part.block === null || part.block > place.block) continue;
            // The last one that begins before: an empty paragraph is not
            // printed, so the caret is after the one before it.
            if (!found || part.block > found.part.block! || (part.block === found.part.block && (part.block < place.block || part.from <= place.at))) {
                found = { page, part };
            }
        }
    }
    if (found) return found;
    const start = book.starts.find((s) => s.doc === place.doc);
    return start ? { page: start.page, part: null } : null;
}

/** The number of a page, as the reader says it. */
export function numberOf(book: BookPages, page: number): string {
    const { number } = book.pages[page] ?? {};
    if (number) return String(number);
    // Without printed numbers the pages are counted.
    return book.pages.some((p) => p.number) ? "–" : String(page + 1);
}

/** The page that has this number printed. */
export function pageNumbered(book: BookPages, number: number): number | null {
    const printed = book.pages.findIndex((p) => p.number === number);
    if (printed >= 0) return printed;
    const last = book.pages.length - 1;
    if (book.pages.some((p) => p.number)) return number < 1 ? 0 : last;
    return Math.min(Math.max(number - 1, 0), last);
}

/** The folder or document that a page is in the middle of. */
export function partOfBook(book: BookPages, page: number, chapters = false): BookStart | null {
    let found: BookStart | null = null;
    for (const start of book.starts) {
        if (start.page > page) break;
        if ((start.chapter || !chapters) && start.title) found = start;
    }
    return found;
}
