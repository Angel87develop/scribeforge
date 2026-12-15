/// Dragging somebody over a card to make them family: over, under or beside
/// it, depending on where they are let go.

import { useCallback, useRef, useState } from "react";
import { t } from "../../../shared/i18n";
import { follow } from "../../Relationship Map/lib/follow";
import type { Relative } from "../lib/changes";
import { isStranger } from "../lib/family";

export interface Over {
    id: string;
    /** Null over a stranger: it is to say who they are. */
    zone: Relative | null;
}

/** What letting go here would do, next to the pointer: the zones of a card are
 *  too small to be read when the tree is seen from afar. */
const SAYS: Record<Relative, string> = {
    parent: "Parent of {names}",
    sibling: "Sibling of {names}",
    partner: "Partner of {names}",
    child: "Child of {names}",
};

function under(e: PointerEvent, dragged: string): Over | null {
    const el = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>("[data-person]");
    const id = el?.dataset.person;
    if (!el || !id || id === dragged) return null;
    if (isStranger(id)) return { id, zone: null };
    const r = el.getBoundingClientRect();
    const [x, y] = [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height];
    return { id, zone: y < 0.3 ? "parent" : y > 0.7 ? "child" : x < 0.5 ? "sibling" : "partner" };
}

interface Options {
    nameOf: (id: string) => string;
    onClick: (id: string) => void;
    onDrop: (dragged: string, over: Over) => void;
}

export function useJoining(options: Options) {
    const [over, setOver] = useState<Over | null>(null);
    const latest = useRef(options);
    latest.current = options;

    /** `click` is false where the button does it by itself. */
    const grab = useCallback((e: React.PointerEvent, id: string, click = true) => {
        if (e.button !== 0) return;
        let ghost: HTMLElement | null = null;
        const what = document.createElement("small");
        follow(e, {
            move: (m) => {
                if (!ghost) {
                    ghost = document.createElement("div");
                    ghost.className = "rm-ghost";
                    ghost.append(latest.current.nameOf(id), what);
                    document.body.append(ghost);
                }
                ghost.style.transform = `translate(${m.clientX + 12}px, ${m.clientY + 10}px)`;
                const next = under(m, id);
                what.textContent = !next ? "" : next.zone ? t(SAYS[next.zone], { names: latest.current.nameOf(next.id) }) : t("Is the one unknown");
                setOver((old) => (old?.id === next?.id && old?.zone === next?.zone ? old : next));
            },
            end: (done, moved, m) => {
                ghost?.remove();
                setOver(null);
                if (!done) return;
                if (!moved) return click ? latest.current.onClick(id) : undefined;
                const at = m && under(m, id);
                if (at) latest.current.onDrop(id, at);
            },
        });
    }, []);
    return { over, grab };
}
