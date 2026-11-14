/// Grid mode: drag a card by its icon to reorder the folder. Dropping on the
/// left or right half of a card places it before or after that card.

import { useRef, useState } from "react";
import { api, type DocumentMetaDto } from "../../../shared/ipc";

type Side = "before" | "after";

export function useGridReorder(folderId: string, children: DocumentMetaDto[], onRefresh: () => void, onError: (msg: string) => void) {
    const dragId = useRef<string | null>(null);
    const [dropHint, setDropHint] = useState<{ id: string; side: Side } | null>(null);

    async function dropOn(targetId: string, side: Side) {
        const dragged = dragId.current;
        dragId.current = null;
        setDropHint(null);
        if (!dragged || dragged === targetId) return;
        const rest = children.filter((d) => d.id !== dragged);
        const at = rest.findIndex((d) => d.id === targetId);
        if (at < 0) return;
        try {
            await api.moveDocument(dragged, folderId, side === "before" ? at : at + 1);
            onRefresh();
        } catch (e) {
            onError(String(e));
        }
    }

    /** The grip (the card's icon) that starts the drag. */
    const gripProps = (d: DocumentMetaDto) => ({
        draggable: true,
        onDragStart: (e: React.DragEvent) => {
            dragId.current = d.id;
            e.dataTransfer.effectAllowed = "move";
            e.dataTransfer.setData("text/plain", d.id);
        },
        onDragEnd: () => {
            dragId.current = null;
            setDropHint(null);
        },
    });

    /** The card itself, which accepts the drop. */
    const cardDropProps = (d: DocumentMetaDto) => ({
        onDragOver: (e: React.DragEvent<HTMLDivElement>) => {
            if (!dragId.current || dragId.current === d.id) return;
            e.preventDefault();
            const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
            const side: Side = e.clientX < r.left + r.width / 2 ? "before" : "after";
            if (dropHint?.id !== d.id || dropHint.side !== side) setDropHint({ id: d.id, side });
        },
        onDragLeave: (e: React.DragEvent<HTMLDivElement>) => {
            if (!(e.currentTarget as HTMLElement).contains(e.relatedTarget as Node)) {
                setDropHint((h) => (h?.id === d.id ? null : h));
            }
        },
        onDrop: (e: React.DragEvent<HTMLDivElement>) => {
            e.preventDefault();
            const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
            void dropOn(d.id, e.clientX < r.left + r.width / 2 ? "before" : "after");
        },
    });

    return { dropHint, gripProps, cardDropProps };
}
