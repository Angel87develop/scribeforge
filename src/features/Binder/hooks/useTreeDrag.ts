/// Drag and drop inside the binder tree. The top or bottom edge of a row
/// reorders; the middle drops the item inside the row, so a document dropped
/// on another document becomes its subdocument (cycle rules apply).

import { useRef, useState } from "react";
import type { DocumentMetaDto } from "../../../shared/ipc";
import { api } from "../../../shared/ipc";
import { dropZoneAt, planDrop, type DropZone } from "../binderTree";

interface Deps {
    binder: DocumentMetaDto[];
    expanded: Set<string>;
    onToggle: (id: string) => void;
    onRefresh: () => void;
    onError: (msg: string) => void;
}

export function useTreeDrag({ binder, expanded, onToggle, onRefresh, onError }: Deps) {
    const dragId = useRef<string | null>(null);
    const [dropHint, setDropHint] = useState<{ id: string; zone: DropZone } | null>(null);

    const start = (e: React.DragEvent, id: string) => {
        dragId.current = id;
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("text/plain", id);
    };

    const end = () => {
        dragId.current = null;
        setDropHint(null);
    };

    /** Shows where the dragged item would land over `targetId`. */
    const over = (e: React.DragEvent, targetId: string, allowSiblings: boolean) => {
        const dragging = dragId.current;
        if (!dragging) return;
        const zone = dropZoneAt(e, allowSiblings);
        if (!planDrop(binder, dragging, targetId, zone)) {
            if (dropHint) setDropHint(null);
            return;
        }
        e.preventDefault();
        e.dataTransfer.dropEffect = "move";
        if (dropHint?.id !== targetId || dropHint.zone !== zone) {
            setDropHint({ id: targetId, zone });
        }
    };

    const leave = (e: React.DragEvent, targetId: string) => {
        if (!(e.currentTarget as HTMLElement).contains(e.relatedTarget as Node)) {
            setDropHint((h) => (h?.id === targetId ? null : h));
        }
    };

    const drop = (e: React.DragEvent, targetId: string, allowSiblings: boolean) => {
        e.preventDefault();
        void apply(targetId, dropZoneAt(e, allowSiblings));
    };

    async function apply(targetId: string, zone: DropZone) {
        const dragging = dragId.current;
        dragId.current = null;
        setDropHint(null);
        if (!dragging) return;
        const plan = planDrop(binder, dragging, targetId, zone);
        if (!plan) return;
        try {
            if (plan.kind === "trash") {
                await api.moveToTrash(dragging);
            } else {
                await api.moveDocument(dragging, plan.parent, plan.index);
                if (zone === "into" && !expanded.has(plan.parent)) onToggle(plan.parent);
            }
            onRefresh();
        } catch (e) {
            onError(String(e));
        }
    }

    return { dropHint, start, end, over, leave, drop };
}
