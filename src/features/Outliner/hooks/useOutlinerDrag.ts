/// Drag rows to reorder them or drop one inside another, with the same rules as
/// the binder. Off while a sort is active, because the rows on screen are not
/// in binder order then.

import { useRef, useState } from "react";
import { api, type DocumentMetaDto } from "../../../shared/ipc";
import { dropZoneAt, planDrop, type DropZone } from "../../binder/binderTree";

interface Deps {
    binder: DocumentMetaDto[];
    onExpand: (id: string) => void;
    onRefresh: () => void;
    onError: (msg: string) => void;
}

export function useOutlinerDrag({ binder, onExpand, onRefresh, onError }: Deps) {
    const dragId = useRef<string | null>(null);
    const [dropHint, setDropHint] = useState<{ id: string; zone: DropZone } | null>(null);

    async function drop(targetId: string, zone: DropZone) {
        const dragging = dragId.current;
        dragId.current = null;
        setDropHint(null);
        if (!dragging) return;
        const plan = planDrop(binder, dragging, targetId, zone);
        if (!plan) return;
        try {
            if (plan.kind === "trash") await api.moveToTrash(dragging);
            else await api.moveDocument(dragging, plan.parent, plan.index);
            // Dropped inside a row: show the new child.
            if (zone === "into") onExpand(targetId);
            onRefresh();
        } catch (e) {
            onError(String(e));
        }
    }

    /** Row handlers for the drag and drop. */
    const rowProps = (id: string, enabled: boolean) => ({
        draggable: enabled,
        onDragStart: (e: React.DragEvent) => {
            dragId.current = id;
            e.dataTransfer.effectAllowed = "move";
            e.dataTransfer.setData("text/plain", id);
        },
        onDragEnd: () => {
            dragId.current = null;
            setDropHint(null);
        },
        onDragOver: (e: React.DragEvent) => {
            const dragging = dragId.current;
            if (!dragging) return;
            const zone = dropZoneAt(e, true);
            if (!planDrop(binder, dragging, id, zone)) return;
            e.preventDefault();
            if (dropHint?.id !== id || dropHint.zone !== zone) setDropHint({ id, zone });
        },
        onDragLeave: (e: React.DragEvent) => {
            if (!(e.currentTarget as HTMLElement).contains(e.relatedTarget as Node)) {
                setDropHint((h) => (h?.id === id ? null : h));
            }
        },
        onDrop: (e: React.DragEvent) => {
            e.preventDefault();
            void drop(id, dropZoneAt(e, true));
        },
    });

    return { dropHint, rowProps };
}
