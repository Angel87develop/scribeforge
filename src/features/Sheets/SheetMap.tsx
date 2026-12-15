/// The map of the sheets of a type, or of every sheet there is: the story map
/// (`../Relationship Map/StoryMap.tsx`) with sheets for cards.

import { useEffect, useMemo } from "react";
import type { SheetDto } from "../../shared/ipc";
import type { Card } from "../Relationship Map/lib/subjects";
import { StoryMap, type MapProps } from "../Relationship Map/StoryMap";
import { SheetDialog } from "./components/SheetDialog";
import { sortingField, tagOf, type SheetKindInfo } from "./lib/kinds";
import { everythingSubject, typeSubject } from "./lib/subject";
import { useSheets } from "./sheets";

interface Props extends MapProps {
    /** The id of the type; null for all of them. */
    type: string | null;
    /** Read the binder again. */
    onRefresh: () => Promise<void>;
}

const cardOf = (sheet: SheetDto, kind: SheetKindInfo, tag: string): Card => ({
    id: sheet.id,
    name: sheet.name,
    color: sheet.color || kind.color,
    portrait: sheet.picture,
    tag,
    aliases: [],
});

export function SheetMap({ type, onRefresh, ...props }: Props) {
    const { sheets, kinds, kindOf, create, setField, reload } = useSheets();
    // What was written in the editor since the last time.
    useEffect(() => void reload(), [reload]);
    const kind = type === null ? null : kindOf(type);
    const subject = useMemo(() => (kind ? typeSubject(kind) : everythingSubject(kinds)), [kind, kinds]);
    const cards = useMemo(
        () =>
            sheets
                ?.filter((s) => !kind || s.kind === kind.id)
                .map((s) => cardOf(s, kindOf(s.kind), kind ? (tagOf(s, kind)?.id ?? "") : s.kind)) ?? null,
        [sheets, kind, kindOf],
    );
    return (
        <StoryMap
            {...props}
            subject={subject}
            cards={cards}
            kinds={kind ? undefined : kinds}
            onAddCard={async (name, id) => (await create(id ?? type ?? "character", name)) !== null}
            onTag={(id, tag) => {
                const field = kind && sortingField(kind);
                if (field) void setField(id, field.label, tag);
            }}
            profile={(id, onOpenSheet, onClose) => {
                const sheet = sheets?.find((s) => s.id === id);
                return (
                    sheet && (
                        <SheetDialog
                            key={id}
                            sheet={sheet}
                            binder={props.binder}
                            onRefresh={onRefresh}
                            onOpenSheet={onOpenSheet}
                            onClose={onClose}
                            onError={props.onError}
                        />
                    )
                );
            }}
        />
    );
}
