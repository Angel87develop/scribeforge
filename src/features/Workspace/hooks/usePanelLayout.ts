/// Side panels (binder, inspector), their widths, and the zoom of the body.
/// Open state and widths are remembered in localStorage.

import { useCallback, useEffect, useState } from "react";
import {
    BINDER_DEFAULT_WIDTH,
    BINDER_KEY,
    BINDER_OPEN_KEY,
    EDITOR_MIN_WIDTH,
    INSPECTOR_DEFAULT_WIDTH,
    INSPECTOR_KEY,
    INSPECTOR_OPEN_KEY,
    PANEL_MAX_WIDTH,
    PANEL_MIN_WIDTH,
    loadWidth,
} from "../model";

export function usePanelLayout() {
    const [binderOpen, setBinderOpen] = useState(() => localStorage.getItem(BINDER_OPEN_KEY) !== "0");
    const [inspectorOpen, setInspectorOpen] = useState(() => localStorage.getItem(INSPECTOR_OPEN_KEY) !== "0");
    const [binderWidth, setBinderWidth] = useState(() => loadWidth(BINDER_KEY, BINDER_DEFAULT_WIDTH));
    const [inspectorWidth, setInspectorWidth] = useState(() => loadWidth(INSPECTOR_KEY, INSPECTOR_DEFAULT_WIDTH));
    const [zoom, setZoom] = useState(1);

    useEffect(() => {
        localStorage.setItem(BINDER_KEY, String(binderWidth));
    }, [binderWidth]);
    useEffect(() => {
        localStorage.setItem(INSPECTOR_KEY, String(inspectorWidth));
    }, [inspectorWidth]);

    /** Dragging a resizer widens one side panel and narrows the editor; the
     *  editor always keeps EDITOR_MIN_WIDTH. Double-click restores the default. */
    const startResize = useCallback(
        (which: "binder" | "inspector") => (e: React.MouseEvent) => {
            e.preventDefault();
            const handle = e.currentTarget as HTMLElement;
            const startX = e.clientX;
            const startW = which === "binder" ? binderWidth : inspectorWidth;
            const other = which === "binder" ? (inspectorOpen ? inspectorWidth : 0) : binderOpen ? binderWidth : 0;
            const max = Math.max(PANEL_MIN_WIDTH, Math.min(PANEL_MAX_WIDTH, window.innerWidth - other - EDITOR_MIN_WIDTH));
            handle.classList.add("active");
            document.body.classList.add("col-resizing");
            const onMove = (ev: MouseEvent) => {
                const delta = ev.clientX - startX;
                const next = which === "binder" ? startW + delta : startW - delta;
                const clamped = Math.max(PANEL_MIN_WIDTH, Math.min(max, next));
                if (which === "binder") setBinderWidth(clamped);
                else setInspectorWidth(clamped);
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
        [binderWidth, inspectorWidth, binderOpen, inspectorOpen],
    );

    return {
        binderOpen,
        setBinderOpen,
        inspectorOpen,
        setInspectorOpen,
        binderWidth,
        setBinderWidth,
        inspectorWidth,
        setInspectorWidth,
        zoom,
        setZoom,
        startResize,
    };
}
