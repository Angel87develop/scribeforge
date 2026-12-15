/// The pages of the book, kept as the text, the binder and the design are at
/// each moment, and the place that is being written.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api, type BookDto, type BookPages, type BookPart, type CompileSettings, type DocumentMetaDto } from "../../../shared/ipc";
import type { TextPlace } from "../../Editor/textPlace";
import { pageOf } from "../lib/places";

/** The page and the paragraph where the caret of the editor is. */
export interface Writing {
    page: number;
    part: BookPart | null;
}

export interface BookDeps {
    /** A new one each time that a text, a title or the order changes. */
    binder: DocumentMetaDto[];
    /** Changes when text changes outside the editors. */
    reloadToken: number;
    /** Waits for the text that is on its way to the project. */
    settled: () => Promise<void>;
    /** Where the caret of the editor is. */
    getPlace: () => TextPlace | null;
    /** The project has something to save. */
    onChanged: () => void;
    onError: (message: string) => void;
}

/** Between one key and the next, the pages wait. */
const PAUSE = 160;

export function useBook({ binder, reloadToken, settled, getPlace, onChanged, onError }: BookDeps) {
    const [design, setDesign] = useState<BookDto | null>(null);
    const [pages, setPages] = useState<BookPages | null>(null);
    const [version, setVersion] = useState(0);
    /** The workspace gives new ones each time that it is drawn. */
    const calls = useRef({ settled, getPlace, onChanged, onError });
    calls.current = { settled, getPlace, onChanged, onError };

    useEffect(() => {
        api.getBook()
            .then(setDesign)
            .catch((e) => calls.current.onError(String(e)));
    }, []);

    // Lay out again. Only the last one that was asked for counts.
    const asked = useRef(0);
    const first = useRef(true);
    useEffect(() => {
        const mine = ++asked.current;
        const timer = window.setTimeout(
            async () => {
                try {
                    await calls.current.settled();
                    if (mine !== asked.current) return;
                    const next = await api.layOutBook();
                    if (mine === asked.current) setPages(next);
                } catch (e) {
                    calls.current.onError(String(e));
                }
            },
            first.current ? 0 : PAUSE,
        );
        first.current = false;
        return () => window.clearTimeout(timer);
    }, [binder, reloadToken, version]);
    useEffect(() => () => void asked.current++, []);

    // ---- Its design --------------------------------------------------------

    const current = useRef(design);
    current.current = design;
    const saving = useRef<number | null>(null);
    const store = useCallback(async () => {
        if (saving.current === null) return;
        window.clearTimeout(saving.current);
        saving.current = null;
        const book = current.current;
        if (!book) return;
        try {
            await api.saveBook(book.own ? book.settings : null, book.title, book.author);
            // Without its own design, the one of the writing format.
            if (!book.own) {
                const fresh = await api.getBook();
                if (current.current === book) setDesign(fresh);
            }
            setVersion((v) => v + 1);
            calls.current.onChanged();
        } catch (e) {
            calls.current.onError(String(e));
        }
    }, []);
    const change = useCallback(
        (patch: Partial<BookDto>) => {
            if (!current.current) return;
            current.current = { ...current.current, ...patch };
            setDesign(current.current);
            if (saving.current !== null) window.clearTimeout(saving.current);
            saving.current = window.setTimeout(() => void store(), 300);
        },
        [store],
    );
    const setSettings = useCallback(
        (patch: Partial<CompileSettings>) => {
            const book = current.current;
            if (book) change({ own: true, settings: { ...book.settings, ...patch } });
        },
        [change],
    );
    useEffect(() => () => void store(), [store]);

    // ---- What is being written ---------------------------------------------

    const [place, setPlace] = useState<TextPlace | null>(getPlace);
    useEffect(() => {
        let timer: number | null = null;
        const onMove = () => {
            timer ??= window.setTimeout(() => {
                timer = null;
                const now = calls.current.getPlace();
                // Without an editor, the last place there was.
                if (now) setPlace((old) => (old && old.doc === now.doc && old.block === now.block && old.at === now.at ? old : now));
            }, 120);
        };
        document.addEventListener("selectionchange", onMove);
        return () => {
            document.removeEventListener("selectionchange", onMove);
            if (timer !== null) window.clearTimeout(timer);
        };
    }, []);
    const writing = useMemo<Writing | null>(() => (pages && place ? pageOf(pages, place) : null), [pages, place]);

    return { design, pages, place, writing, change, setSettings, store };
}
