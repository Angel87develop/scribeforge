/// The wheel zooms where the pointer is. Touchpads, which also move sideways,
/// move the map; pinching on them zooms.

import { useEffect, type RefObject } from "react";
import type { MapView } from "./useView";

export function useWheel(canvas: RefObject<HTMLDivElement | null>, view: MapView) {
    useEffect(() => {
        const el = canvas.current;
        if (!el) return;
        const onWheel = (e: WheelEvent) => {
            const inside = (e.target as Element).closest<HTMLElement>(".rm-item.selected .rm-scroll");
            if (inside && inside.scrollHeight > inside.clientHeight && !e.ctrlKey) return;
            e.preventDefault();
            if (e.deltaX && !e.ctrlKey) {
                const v = view.now.current;
                return view.set({ ...v, x: v.x - e.deltaX, y: v.y - e.deltaY });
            }
            const r = el.getBoundingClientRect();
            const lines = e.deltaMode === WheelEvent.DOM_DELTA_LINE ? 16 : 1;
            const by = Math.max(-240, Math.min(240, e.deltaY * lines));
            view.zoomAt({ x: e.clientX - r.left, y: e.clientY - r.top }, Math.exp(-by * (e.ctrlKey ? 0.008 : 0.0016)));
        };
        el.addEventListener("wheel", onWheel, { passive: false });
        return () => el.removeEventListener("wheel", onWheel);
    }, [canvas, view]);
}
