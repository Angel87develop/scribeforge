/// Moving around the tree: dragging the sheet, and the wheel.

import { useState, type RefObject } from "react";
import type { MapView } from "../../Relationship Map/hooks/useView";
import { useWheel } from "../../Relationship Map/hooks/useWheel";
import { follow } from "../../Relationship Map/lib/follow";

interface Options {
    canvas: RefObject<HTMLDivElement | null>;
    view: MapView;
    /** A click where there is nothing. */
    onEmpty: () => void;
}

export function useCanvas({ canvas, view, onEmpty }: Options) {
    const [panning, setPanning] = useState(false);

    /** `click`: what a click does there instead. */
    const onPointerDown = (e: React.PointerEvent, click?: () => void) => {
        if (e.button > 1) return;
        const line = !!(e.target as Element).closest(".ft-line, .ft-loose");
        const from = view.now.current;
        const left = e.button === 0;
        e.currentTarget instanceof HTMLElement && e.currentTarget.focus({ preventScroll: true });
        follow(e, {
            move: (m) => {
                setPanning(true);
                view.set({ ...view.now.current, x: from.x + m.clientX - e.clientX, y: from.y + m.clientY - e.clientY });
            },
            end: (done, moved) => {
                setPanning(false);
                // The lines have their own click.
                if (done && !moved && left && !line) (click ?? onEmpty)();
            },
        });
    };

    useWheel(canvas, view);
    return { panning, onPointerDown };
}
