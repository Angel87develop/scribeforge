/// The relationships of a character, or of a place, that are kept in the sheets
/// of others: the ones that start from them. They are changed there or on the
/// map.

import { useEffect, useState } from "react";
import { api, type DocumentMetaDto, type MapAbout, type Relationship, type Sheet } from "../../shared/ipc";
import { t } from "../../shared/i18n";
import { IconOpen } from "../../shared/ui/Icons";
import { colorOf, wordOf } from "../Relationship Map/lib/kinds";

interface Props {
    about: MapAbout;
    documentId: string;
    /** The ones of this sheet: the others are read again when they change. */
    own: Sheet["relations"];
    binder: DocumentMetaDto[];
    onOpenDocument: (id: string) => void;
}

export function RelationsFromOthers({ about, documentId, own, binder, onOpenDocument }: Props) {
    const [all, setAll] = useState<Relationship[]>([]);
    useEffect(() => {
        let cancelled = false;
        api.listRelationships(about)
            .then((list) => !cancelled && setAll(list))
            .catch(() => undefined);
        return () => {
            cancelled = true;
        };
    }, [about, documentId, own]);

    return (
        <>
            {all.map((r) => {
                const other = r.to === documentId && binder.find((d) => d.id === r.from);
                if (!other) return null;
                return (
                    <div key={r.id} className="sheet-relation from-other" title={t("Kept in the sheet of {name}", { name: other.title })}>
                        <span>
                            <i style={{ background: colorOf(r) }} />
                            {wordOf(r, documentId) || t("No name")}
                        </span>
                        <span>
                            {r.mutual ? "⇄" : "←"} {other.title}
                        </span>
                        <button
                            type="button"
                            className="defs-btn"
                            title={t("Open {title}", { title: other.title })}
                            onClick={() => onOpenDocument(other.id)}
                        >
                            <IconOpen size={12} />
                        </button>
                    </div>
                );
            })}
        </>
    );
}
