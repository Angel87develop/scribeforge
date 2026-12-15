/// A sheet in the gallery: its picture or emblem, its name, what it is and the
/// first things that are written in it.

import type { SheetDto } from "../../../shared/ipc";
import { tn } from "../../../shared/i18n";
import { IconRelations } from "../../../shared/ui/Icons";
import { noKind, tagOf, type SheetKindInfo } from "../lib/kinds";
import { excerpt } from "../lib/library";
import { SheetAvatar } from "./SheetAvatar";

interface Props {
    sheet: SheetDto;
    /** Absent when its type was deleted. */
    kind: SheetKindInfo | undefined;
    /** Say the type too, among sheets of others. */
    showKind: boolean;
    picked: boolean;
    onPick: () => void;
    onOpen: () => void;
}

export function SheetCard({ sheet, kind = noKind(), showKind, picked, onPick, onOpen }: Props) {
    const tag = tagOf(sheet, kind);
    const lines = excerpt(sheet, kind, tag?.name);
    const relations = tn(sheet.relations, "{n} relationship", "{n} relationships");
    return (
        <button
            type="button"
            data-sheet={sheet.id}
            className="sl-card"
            aria-pressed={picked}
            style={{ "--type": sheet.color || kind.color } as React.CSSProperties}
            onClick={onPick}
            onDoubleClick={onOpen}
        >
            <SheetAvatar sheet={sheet} kind={kind} size={54} />
            <span className="sl-card-head">
                <b>{sheet.name}</b>
                {(showKind || tag) && (
                    <span className="sl-card-tag">
                        {showKind && <span>{kind.name}</span>}
                        {tag && (
                            <span>
                                <i style={{ background: tag.color }} />
                                {tag.name}
                            </span>
                        )}
                    </span>
                )}
            </span>
            {lines.length > 0 && (
                <span className="sl-card-text">
                    {lines.map((f) => (
                        <span key={f.label}>
                            <i>{f.label}</i> {f.value}
                        </span>
                    ))}
                </span>
            )}
            {sheet.relations > 0 && (
                <span className="sl-card-relations" title={relations} aria-label={relations}>
                    <IconRelations size={11} /> {sheet.relations}
                </span>
            )}
        </button>
    );
}
