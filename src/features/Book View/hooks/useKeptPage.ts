/// The page that is open. When the pages are laid out again, with another
/// design or another text, it is the one that has the same paragraph now.

import { useCallback, useLayoutEffect, useRef, useState } from "react";
import type { BookPages } from "../../../shared/ipc";
import type { TextPlace } from "../../Editor/textPlace";
import { pageOf } from "../lib/places";

type Next = number | null | ((old: number | null) => number | null);

export function useKeptPage(book: BookPages | null) {
    const [page, set] = useState<number | null>(null);
    const before = useRef<BookPages | null>(null);
    /** What the page was opened for. It stays while the design changes, so
     *  that many small changes do not move the book little by little. */
    const place = useRef<TextPlace | null>(null);

    const setPage = useCallback((next: Next) => {
        place.current = null;
        set(next);
    }, []);

    useLayoutEffect(() => {
        const old = before.current;
        before.current = book;
        if (!old || !book || old === book || page === null) return;
        if (!place.current) {
            const first = old.pages[Math.min(page, old.pages.length - 1)]?.parts.find((p) => p.block !== null);
            if (first) place.current = { doc: first.doc, block: first.block!, at: first.from };
        }
        const now = place.current && pageOf(book, place.current);
        if (now) set(now.page);
    }, [book, page]);

    return { page, setPage };
}
