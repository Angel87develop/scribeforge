/// Freeform mode: cards are placed anywhere and dragged by their header. The
/// positions are saved per document and never change the binder order.
/// "Tidy Up" puts every card back on the grid.

import { useCallback, useEffect, useRef, useState } from "react";
import { api, type CardPos, type DocumentMetaDto } from "../../../shared/ipc";
import { CARD_H, CARD_W, PAD, slot } from "../lib/cardLayout";

interface FreeDrag {
    id: string;
    startX: number;
    startY: number;
    orig: CardPos;
    moved: boolean;
}

export function useFreeLayout(
    folderId: string,
    children: DocumentMetaDto[],
    cols: number,
    enabled: boolean,
    onSelect: (id: string) => void,
    onRefresh: () => void,
    onError: (msg: string) => void,
) {
    const [positions, setPositions] = useState<Record<string, CardPos>>({});
    const freeDrag = useRef<FreeDrag | null>(null);

    useEffect(() => {
        const next: Record<string, CardPos> = {};
        children.forEach((d, i) => {
            next[d.id] = d.card_pos ?? slot(i, cols);
        });
        setPositions(next);
    }, [children, cols]);

    const startFreeDrag = useCallback(
        (e: React.PointerEvent, id: string) => {
            if (!enabled || e.button !== 0) return;
            if ((e.target as HTMLElement).closest("textarea, button")) return;
            const orig = positions[id];
            if (!orig) return;
            // On the title field a plain click still edits it; the drag only
            // starts once the pointer moves.
            if (!(e.target as HTMLElement).closest("input")) e.preventDefault();
            (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
            freeDrag.current = { id, startX: e.clientX, startY: e.clientY, orig, moved: false };
            onSelect(id);
        },
        [enabled, positions, onSelect],
    );

    const moveFreeDrag = useCallback((e: React.PointerEvent) => {
        const d = freeDrag.current;
        if (!d) return;
        const dx = e.clientX - d.startX;
        const dy = e.clientY - d.startY;
        if (!d.moved && Math.abs(dx) + Math.abs(dy) < 3) return;
        if (!d.moved) {
            (document.activeElement as HTMLElement | null)?.blur();
            window.getSelection()?.removeAllRanges();
        }
        d.moved = true;
        setPositions((prev) => ({
            ...prev,
            [d.id]: { x: Math.max(0, d.orig.x + dx), y: Math.max(0, d.orig.y + dy) },
        }));
    }, []);

    const endFreeDrag = useCallback(() => {
        const d = freeDrag.current;
        freeDrag.current = null;
        if (!d || !d.moved) return;
        setPositions((prev) => {
            const pos = prev[d.id];
            if (pos) {
                api.updateDocument({ id: d.id, card_pos: { x: Math.round(pos.x), y: Math.round(pos.y) } }).catch((err) =>
                    onError(String(err)),
                );
            }
            return prev;
        });
    }, [onError]);

    async function tidyUp() {
        try {
            await api.resetCardPositions(folderId);
            onRefresh();
        } catch (e) {
            onError(String(e));
        }
    }

    /** The space the free layout needs, so the board can scroll to every card. */
    const canvas = Object.values(positions).reduce(
        (acc, p) => ({ w: Math.max(acc.w, p.x + CARD_W + PAD), h: Math.max(acc.h, p.y + CARD_H + PAD) }),
        { w: 0, h: 0 },
    );

    return { positions, startFreeDrag, moveFreeDrag, endFreeDrag, tidyUp, canvas };
}
