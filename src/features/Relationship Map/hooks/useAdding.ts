/// Adding notes, pictures, chapters… to the map: where they were dropped, or
/// in a free place near the middle of what is seen.

import { useCallback, type MutableRefObject, type RefObject } from "react";
import type { MapItem, RelationshipMapDto } from "../../../shared/ipc";
import { t } from "../../../shared/i18n";
import { addTextImage } from "../../Text Images/lib/imageStore";
import { prepareImage } from "../../Text Images/lib/prepareImage";
import { freePlace } from "../lib/arrange";
import { newItem } from "../lib/changes";
import { allBoxes, type Point } from "../lib/geometry";
import { DOCUMENT_SIZE, fresh, IMAGE_SIDE, type NewItem } from "../lib/items";
import type { Insets, MapView } from "./useView";

interface Options {
    canvas: RefObject<HTMLDivElement | null>;
    control: MapView;
    /** What the panels cover. */
    covered: MutableRefObject<Insets>;
    current: MutableRefObject<RelationshipMapDto | null>;
    locked: boolean;
    /** `write`: the item to write in at once. */
    onAdd: (items: MapItem[], write?: string) => void;
    onProblem: (message: string) => void;
}

export function useAdding({ canvas, control, covered, current, locked, onAdd, onProblem }: Options) {
    /** A point of the window on the map, or the middle of what is seen. */
    const pointAt = useCallback(
        (at?: Point): Point => {
            if (at) return control.toMap(at.x, at.y);
            const r = canvas.current!.getBoundingClientRect();
            const c = control.center(covered.current);
            return control.toMap(c.x + r.left, c.y + r.top);
        },
        [canvas, control, covered],
    );

    /** The middle of a new thing of this size. */
    const roomFor = (w: number, h: number, at?: Point): Point => {
        const p = pointAt(at);
        if (at || !current.current) return p;
        const free = freePlace(allBoxes(current.current), p, w, h);
        return { x: free.x + w / 2, y: free.y + h / 2 };
    };

    function addNew(kind: NewItem, variant?: number, at?: Point) {
        if (locked) return;
        const { content, size } = fresh(kind, variant);
        const item = newItem(content, roomFor(size.w, size.h, at), size);
        onAdd([item], kind === "shape" || kind === "palette" ? undefined : item.id);
    }

    /** A note that says something already. */
    function addNote(text: string) {
        const { content, size } = fresh("note");
        onAdd([newItem({ ...content, text } as typeof content, roomFor(size.w, size.h), size)]);
    }

    async function addImages(files: File[], at?: Point) {
        if (locked) return;
        const made: MapItem[] = [];
        for (const file of files) {
            try {
                const { dataUrl, width, height } = await prepareImage(file);
                const k = Math.min(1, IMAGE_SIDE / Math.max(width, height));
                const size = { w: Math.max(24, Math.round(width * k)), h: Math.max(24, Math.round(height * k)) };
                const p = roomFor(size.w, size.h, at);
                const step = made.length * 26;
                const image = await addTextImage(dataUrl);
                made.push(newItem({ kind: "image", image }, { x: p.x + step, y: p.y + step }, size));
            } catch {
                onProblem(t("The image could not be read."));
            }
        }
        if (made.length) onAdd(made);
    }

    const addDocument = (document: string, at?: Point) =>
        onAdd([newItem({ kind: "document", document }, roomFor(DOCUMENT_SIZE.w, DOCUMENT_SIZE.h, at), DOCUMENT_SIZE)]);

    return { pointAt, addNew, addNote, addImages, addDocument };
}
