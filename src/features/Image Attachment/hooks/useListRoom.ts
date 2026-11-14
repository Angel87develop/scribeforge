/// The room one image has in the panel: the list's width and the visible
/// height of the Inspector. Images adjust while the panel is resized or the
/// notes are folded.

import { useEffect, useState, type RefObject } from "react";
import { ITEM_CHROME, type Size } from "../lib/imageFiles";

export function useListRoom(listRef: RefObject<HTMLDivElement>): Size {
    const [room, setRoom] = useState<Size>({ w: 0, h: 0 });

    useEffect(() => {
        const list = listRef.current;
        if (!list) return;
        const scroller = list.closest<HTMLElement>(".inspector-body");
        const measure = () => {
            let h = Infinity;
            if (scroller) {
                const cs = getComputedStyle(scroller);
                h = scroller.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) - ITEM_CHROME;
            }
            setRoom({ w: list.clientWidth, h: Math.max(80, h) });
        };
        measure();
        const ro = new ResizeObserver(measure);
        ro.observe(list);
        if (scroller) ro.observe(scroller);
        return () => ro.disconnect();
    }, [listRef]);

    return room;
}
