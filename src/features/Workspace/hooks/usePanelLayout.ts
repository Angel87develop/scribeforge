/// Side panels (binder, the page of the book, inspector), their widths, and the
/// zoom of the body. Open state and widths are remembered in localStorage.

import { useCallback, useEffect, useState } from "react";
import {
    BINDER_DEFAULT_WIDTH,
    BINDER_KEY,
    BINDER_OPEN_KEY,
    BOOK_DEFAULT_WIDTH,
    BOOK_EDITOR_WIDTH,
    BOOK_KEY,
    BOOK_OPEN_KEY,
    EDITOR_MIN_WIDTH,
    INSPECTOR_DEFAULT_WIDTH,
    INSPECTOR_KEY,
    INSPECTOR_OPEN_KEY,
    PANEL_MAX_WIDTH,
    PANEL_MIN_WIDTH,
    loadWidth,
} from "../model";

type PanelName = "binder" | "book" | "inspector";

export function usePanelLayout() {
    const [binderOpen, setBinderOpen] = useState(() => localStorage.getItem(BINDER_OPEN_KEY) !== "0");
    const [inspectorOpen, setInspectorOpen] = useState(() => localStorage.getItem(INSPECTOR_OPEN_KEY) !== "0");
    const [bookOpen, setBookOpen] = useState(() => localStorage.getItem(BOOK_OPEN_KEY) === "1");
    const [binderWidth, setBinderWidth] = useState(() => loadWidth(BINDER_KEY, BINDER_DEFAULT_WIDTH));
    const [inspectorWidth, setInspectorWidth] = useState(() => loadWidth(INSPECTOR_KEY, INSPECTOR_DEFAULT_WIDTH));
    const [bookWidth, setBookWidth] = useState(() => loadWidth(BOOK_KEY, BOOK_DEFAULT_WIDTH));
    const [zoom, setZoom] = useState(1);

    useEffect(() => {
        localStorage.setItem(BINDER_KEY, String(binderWidth));
    }, [binderWidth]);
    useEffect(() => {
        localStorage.setItem(INSPECTOR_KEY, String(inspectorWidth));
    }, [inspectorWidth]);
    useEffect(() => {
        localStorage.setItem(BOOK_KEY, String(bookWidth));
    }, [bookWidth]);

    /** Dragging a resizer widens one side panel and narrows the editor; the
     *  editor always keeps EDITOR_MIN_WIDTH. Double-click restores the default. */
    const startResize = useCallback(
        (which: PanelName) => (e: React.MouseEvent) => {
            e.preventDefault();
            const handle = e.currentTarget as HTMLElement;
            const startX = e.clientX;
            const shown = { binder: binderOpen ? binderWidth : 0, book: bookOpen ? bookWidth : 0, inspector: inspectorOpen ? inspectorWidth : 0 };
            const set = { binder: setBinderWidth, book: setBookWidth, inspector: setInspectorWidth }[which];
            // A panel may be narrower than its width when the window is short
            // of room: start from what is on screen, so it follows the mouse.
            const panel = which === "binder" ? handle.previousElementSibling : handle.nextElementSibling;
            const onScreen = panel instanceof HTMLElement ? panel.getBoundingClientRect().width : 0;
            const startW = onScreen > 0 ? Math.round(onScreen) : shown[which];
            const others = shown.binder + shown.book + shown.inspector - shown[which];
            const max = Math.max(PANEL_MIN_WIDTH, Math.min(PANEL_MAX_WIDTH, window.innerWidth - others - EDITOR_MIN_WIDTH));
            handle.classList.add("active");
            document.body.classList.add("col-resizing");
            const onMove = (ev: MouseEvent) => {
                const delta = ev.clientX - startX;
                const next = which === "binder" ? startW + delta : startW - delta;
                set(Math.max(PANEL_MIN_WIDTH, Math.min(max, next)));
            };
            const onUp = () => {
                handle.classList.remove("active");
                document.body.classList.remove("col-resizing");
                document.removeEventListener("mousemove", onMove);
                document.removeEventListener("mouseup", onUp);
            };
            document.addEventListener("mousemove", onMove);
            document.addEventListener("mouseup", onUp);
        },
        [binderWidth, bookWidth, inspectorWidth, binderOpen, bookOpen, inspectorOpen],
    );

    /** The page beside the text takes the place of the inspector when the
     *  window has no room for both, and is narrower when that is not enough. */
    const showBook = useCallback(
        (open: boolean) => {
            setBookOpen(open);
            localStorage.setItem(BOOK_OPEN_KEY, open ? "1" : "0");
            if (!open) return;
            const room = window.innerWidth - (binderOpen ? binderWidth : 0) - BOOK_EDITOR_WIDTH;
            if (inspectorOpen && room - inspectorWidth < bookWidth) {
                setInspectorOpen(false);
                localStorage.setItem(INSPECTOR_OPEN_KEY, "0");
            }
            setBookWidth((w) => Math.max(PANEL_MIN_WIDTH, Math.min(w, room)));
        },
        [binderOpen, binderWidth, inspectorOpen, inspectorWidth, bookWidth],
    );

    // The window can be smaller than the last time.
    useEffect(() => {
        if (bookOpen) showBook(true);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    return {
        binderOpen,
        setBinderOpen,
        inspectorOpen,
        setInspectorOpen,
        bookOpen,
        showBook,
        binderWidth,
        setBinderWidth,
        inspectorWidth,
        setInspectorWidth,
        bookWidth,
        setBookWidth,
        zoom,
        setZoom,
        startResize,
    };
}
