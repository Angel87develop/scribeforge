/// Everything on the sheet, from the back to the front: shapes and pictures,
/// lines, cards, notes, and the names of the lines over all.

import { memo } from "react";
import type { DocumentMetaDto } from "../../../shared/ipc";
import { BEHIND, type Live, type Scene } from "../hooks/useScene";
import { ItemView, type Patch } from "./ItemView";
import { JoinLine, Labels, Lines } from "./Lines";
import { MapCard } from "./MapCard";

interface Props {
    scene: Scene;
    /** What is pointed out, or null when nothing is. */
    lit: ReadonlySet<string> | null;
    selection: ReadonlySet<string>;
    /** Being written in. */
    editing: string | null;
    locked: boolean;
    /** Show the names of all the lines. */
    labels: boolean;
    joining: Live["joining"];
    erased: Live["erased"];
    documents: ReadonlyMap<string, DocumentMetaDto>;
    onPatch: Patch;
    onStopEditing: () => void;
    onHeight: (id: string, height: number) => void;
    onOpenDocument: (id: string) => void;
}

export const Contents = memo(function Contents(props: Props) {
    const { scene, lit, selection, editing, locked, labels, joining, erased, documents } = props;
    const state = (id: string) =>
        [
            selection.has(id) && "selected",
            lit && !lit.has(id) && "dim",
            joining?.target === id && "target",
            erased?.has(id) && "erased",
        ]
            .filter(Boolean)
            .join(" ");
    const items = (behind: boolean) =>
        scene.items
            .filter((i) => BEHIND.has(i.kind) === behind)
            .map((i) => (
                <ItemView
                    key={i.id}
                    item={i}
                    box={scene.boxes.get(i.id)!}
                    state={state(i.id)}
                    sizable={!locked && selection.size === 1 && selection.has(i.id)}
                    editing={editing === i.id}
                    document={i.kind === "document" ? documents.get(i.document) : undefined}
                    onPatch={props.onPatch}
                    onStopEditing={props.onStopEditing}
                    onHeight={props.onHeight}
                    onOpenDocument={props.onOpenDocument}
                />
            ));
    return (
        <>
            {items(true)}
            <Lines links={scene.links} lit={lit} selection={selection} />
            {scene.cast.map((c) => {
                const { x, y } = scene.boxes.get(c.id)!;
                return <MapCard key={c.id} card={c} x={x} y={y} state={state(c.id)} />;
            })}
            {items(false)}
            <Labels links={scene.links} lit={lit} selection={selection} all={labels} />
            {joining && <JoinLine joining={joining} boxes={scene.boxes} />}
        </>
    );
});
