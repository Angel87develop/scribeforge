/// The sheet that is open beside the gallery, to read it and fill it in.

import { useCallback, useEffect, useRef, useState, type MutableRefObject } from "react";
import { api, type DocumentMetaDto, type Sheet, type SheetDto } from "../../../shared/ipc";
import { t } from "../../../shared/i18n";
import { IconClose, IconOpen, IconRelations, IconTrash } from "../../../shared/ui/Icons";
import { changeType } from "../lib/changeType";
import { SheetForm } from "../SheetForm";
import { useSheets } from "../sheets";
import { SheetAvatar } from "./SheetAvatar";

interface Props {
    sheet: SheetDto;
    binder: DocumentMetaDto[];
    editable: boolean;
    /** Where to leave the function that saves what is pending. */
    flushRef: MutableRefObject<(() => Promise<void>) | null>;
    /** The fields were stored in the open project. */
    onSaved: () => void;
    onError: (message: string) => void;
    /** Read the binder again. */
    onRefresh: () => Promise<void>;
    /** Change the name, the colour or the picture. */
    onLook: () => void;
    onOpen: () => void;
    onMap: () => void;
    /** Go to another document. */
    onGo: (id: string) => void;
    onClose: () => void;
}

const SAVE_MS = 500;

export function SheetDetails(p: Props) {
    const { sheet, editable, flushRef } = p;
    const { id } = sheet;
    const { kinds, kindOf } = useSheets();
    const kind = kindOf(sheet.kind);
    const [written, setWritten] = useState<Sheet | null>(null);
    const pending = useRef<Sheet | null>(null);
    const timer = useRef(0);
    const saving = useRef<Promise<void>>(Promise.resolve());
    const callbacks = useRef(p);
    callbacks.current = p;

    // Read again when its type, or the fields of its type, changed.
    const shape = `${kind.id}\n${kind.fields.map((f) => f.label).join("\n")}`;
    useEffect(() => {
        let gone = false;
        api.getDocument(id)
            .then((doc) => !gone && setWritten(doc.sheet))
            .catch((e) => callbacks.current.onError(String(e)));
        return () => {
            gone = true;
        };
    }, [id, shape]);

    const flush = useCallback((): Promise<void> => {
        window.clearTimeout(timer.current);
        const now = pending.current;
        pending.current = null;
        if (now)
            saving.current = saving.current.then(async () => {
                try {
                    await api.updateDocument({ id, sheet: now });
                    callbacks.current.onSaved();
                } catch (e) {
                    callbacks.current.onError(String(e));
                }
            });
        return saving.current;
    }, [id]);

    useEffect(() => {
        const save = () => void flush();
        flushRef.current = flush;
        window.addEventListener("pagehide", save);
        return () => {
            window.removeEventListener("pagehide", save);
            if (flushRef.current === flush) flushRef.current = null;
            save();
        };
    }, [flush, flushRef]);

    const change = (next: Sheet) => {
        setWritten(next);
        pending.current = next;
        window.clearTimeout(timer.current);
        timer.current = window.setTimeout(() => void flush(), SAVE_MS);
    };

    const toType = async (to: string) => {
        await flush();
        const doc = await api.getDocument(id);
        if (!doc.sheet) return;
        await api.updateDocument({ id, ...changeType(doc.sheet, kind, kindOf(to), p.binder.find((d) => d.id === id)?.icon ?? "") });
        p.onSaved();
        await p.onRefresh();
    };
    const toTrash = async () => {
        if (!confirm(t("Move “{name}” to the Trash?", { name: sheet.name }))) return;
        await flush();
        p.onClose();
        await api.moveToTrash(id);
        p.onSaved();
        await p.onRefresh();
    };
    const attempt = (what: () => Promise<void>) => void what().catch((e) => p.onError(String(e)));

    const own = kinds.filter((k) => !k.builtIn);
    const movable = editable && sheet.kind !== "character" && sheet.kind !== "place" && own.length > 0;
    const known = own.some((k) => k.id === sheet.kind);
    return (
        <aside className="rm-float sl-details" aria-label={sheet.name}>
            <header>
                <button
                    type="button"
                    className="sl-look"
                    disabled={!editable}
                    title={t("Change the name, the colour or the picture")}
                    aria-label={t("Change the name, the colour or the picture")}
                    onClick={p.onLook}
                >
                    <SheetAvatar sheet={sheet} kind={kind} size={62} />
                </button>
                <div>
                    <h2>{sheet.name}</h2>
                    {movable ? (
                        <select value={known ? sheet.kind : ""} aria-label={t("Type of sheet")} onChange={(e) => attempt(() => toType(e.target.value))}>
                            {!known && <option value="">{t("No type")}</option>}
                            {own.map((k) => (
                                <option key={k.id} value={k.id}>
                                    {k.name}
                                </option>
                            ))}
                        </select>
                    ) : (
                        <small>{kind.name}</small>
                    )}
                </div>
                <button type="button" className="rm-button" title={t("Close")} aria-label={t("Close")} onClick={p.onClose}>
                    <IconClose size={13} />
                </button>
            </header>
            <div className="sl-details-body">
                {written && (
                    <SheetForm sheet={written} documentId={id} binder={p.binder} editable={editable} onChange={change} onOpenDocument={p.onGo} />
                )}
            </div>
            <footer>
                <button type="button" onClick={p.onOpen}>
                    <IconOpen size={13} /> {t("Open its text")}
                </button>
                <button type="button" onClick={p.onMap}>
                    <IconRelations size={13} /> {t("See on the map")}
                </button>
                {editable && (
                    <button type="button" className="sl-trash" title={t("Move to Trash")} aria-label={t("Move to Trash")} onClick={() => attempt(toTrash)}>
                        <IconTrash size={14} />
                    </button>
                )}
            </footer>
        </aside>
    );
}
