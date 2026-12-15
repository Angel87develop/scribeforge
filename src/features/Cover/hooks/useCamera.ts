/// What part of the sheet is on the screen. It follows the window while
/// nobody moves it by hand.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { look, within, zoomAt, type Camera, type Size } from "../lib/camera";
import type { Panel } from "../lib/model";
import type { Point, Sheet } from "../lib/sheet";

export type Sight = "sheet" | Panel;

export function useCamera(sheet: Sheet | null) {
    const [size, setSize] = useState<Size>({ w: 0, h: 0 });
    const [sight, setSight] = useState<Sight>("sheet");
    /** Null while it shows the whole of `sight`. */
    const [free, setFree] = useState<Camera | null>(null);

    const fitted = useMemo<Camera>(() => {
        if (!sheet || !size.w) return { x: 0, y: 0, k: 1 };
        const panel = sight !== "sheet" && sheet.panels[sight];
        return look(panel || { x: 0, y: 0, w: sheet.width, h: sheet.height }, size);
    }, [sheet, size, sight]);
    const camera = free ?? fitted;

    const now = useRef({ camera, sheet, size });
    now.current = { camera, sheet, size };
    const set = useCallback((next: Camera) => {
        const { sheet, size } = now.current;
        if (sheet) setFree(within(next, sheet, size));
    }, []);
    const zoom = useCallback(
        (by: number, at?: Point) => {
            const { camera, size } = now.current;
            set(zoomAt(camera, by, at ?? [size.w / 2, size.h / 2]));
        },
        [set],
    );
    const pan = useCallback((x: number, y: number) => set({ ...now.current.camera, x: now.current.camera.x + x, y: now.current.camera.y + y }), [set]);
    const see = useCallback((next: Sight) => {
        setSight(next);
        setFree(null);
    }, []);
    // A panel that is no longer there.
    useEffect(() => {
        if (sheet && sight !== "sheet" && !sheet.panels[sight]) see("sheet");
    }, [sheet, sight, see]);

    return { camera, size, setSize, sight: free ? null : sight, see, zoom, pan };
}

export type CameraState = ReturnType<typeof useCamera>;
