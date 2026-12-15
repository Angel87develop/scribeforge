/// Everything that has a sheet: the characters, the places and whatever else
/// there is in the world of the story, by type. Here the types are made and
/// the sheets are read, filled in and joined without leaving for the binder.
///
/// It covers the workspace while open, like the maps.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { SheetType } from "../../shared/ipc";
import { t, tn } from "../../shared/i18n";
import { IconClose, IconRelations, IconSearch } from "../../shared/ui/Icons";
import { useNotice } from "../Relationship Map/hooks/useNotice";
import { useStored } from "../Relationship Map/hooks/useStored";
import type { MapProps } from "../Relationship Map/StoryMap";
import { Gallery } from "./components/Gallery";
import { SheetDetails } from "./components/SheetDetails";
import { SheetDialog } from "./components/SheetDialog";
import { TypeDialog } from "./components/TypeDialog";
import { TypeList } from "./components/TypeList";
import { useLibraryKeyboard } from "./hooks/useLibraryKeyboard";
import { ALL, inOrder, matching } from "./lib/library";
import { mapOf, tagOf } from "./lib/kinds";
import { fromPreset, type Preset } from "./lib/presets";
import { useSheets } from "./sheets";
import "../Relationship Map/relationship-map.css";
import "../Organization/organization.css";
import "./library.css";

interface Props extends MapProps {
    /** Read the binder again. */
    onRefresh: () => Promise<void>;
}

/** The type that is being made or changed. `isNew`: it is not stored yet. */
interface Editing {
    type: SheetType;
    isNew: boolean;
}

export function Library({ project, binder, focus, readOnly, reloadToken, flushRef, error, onChanged, onSave, onClose, onError, onRefresh }: Props) {
    const { sheets, types, kinds, kindOf, create, reload, openMap } = useSheets();
    const [{ chosen }, remember] = useStored(`sf.library.${project.project_id}`, { chosen: ALL });
    const [query, setQuery] = useState("");
    const [tag, setTag] = useState<string | null>(null);
    const [picked, setPicked] = useState<string | null>(focus);
    const [editing, setEditing] = useState<Editing | null>(null);
    const [profile, setProfile] = useState<string | null>(null);
    const search = useRef<HTMLInputElement>(null);
    /** A field changed, so the open documents are out of date. */
    const changed = useRef(false);
    const { notice } = useNotice(error);
    const editable = !readOnly;

    // What was written in the editor since the last time.
    useEffect(() => void reload(), [reload, reloadToken]);

    const orphans = sheets?.some((s) => !kinds.some((k) => k.id === s.kind)) ?? false;
    const shown = chosen === ALL || kinds.some((k) => k.id === chosen) || (chosen === "other" && orphans) ? chosen : ALL;
    const kind = shown === ALL ? null : kindOf(shown);
    const ofKind = useMemo(
        () => inOrder((sheets ?? []).filter((s) => shown === ALL || kindOf(s.kind).id === shown), shown === ALL ? kinds : []),
        [sheets, shown, kindOf, kinds],
    );
    const list = useMemo(
        () => ofKind.filter((s) => matching(s, query) && (!kind || tag === null || tagOf(s, kind)?.id === tag)),
        [ofKind, query, kind, tag],
    );
    const sheet = sheets?.find((s) => s.id === picked);
    const dressed = sheets?.find((s) => s.id === profile);

    const choose = (id: string) => {
        remember({ chosen: id });
        setTag(null);
        if (id !== ALL && sheet && sheet.kind !== id) setPicked(null);
    };

    const flush = useCallback(async () => {
        await flushRef.current?.();
    }, [flushRef]);
    const close = async (open?: string) => {
        await flush();
        onClose(changed.current, open);
    };
    const save = async () => {
        await flush();
        await onSave();
    };
    const toMap = async (about: Parameters<typeof openMap>[0], id?: string) => {
        await flush();
        openMap(about, id);
    };
    const onFields = useCallback(() => {
        changed.current = true;
        onChanged();
        void reload();
    }, [onChanged, reload]);

    const addType = (preset: Preset | null) => setEditing({ type: fromPreset(preset), isNew: true });
    const editType = (id: string) => {
        const { name, plural, icon, color, fields } = kindOf(id);
        setEditing({ type: { id, name, plural, icon, color, fields }, isNew: false });
    };

    /** The sheet before or after the one that is shown. */
    const step = (by: number) => {
        const at = list.findIndex((s) => s.id === picked);
        const next = list[at < 0 ? 0 : Math.max(0, Math.min(list.length - 1, at + by))];
        if (next) setPicked(next.id);
    };

    useLibraryKeyboard({
        onSave: () => void save(),
        onFind: () => search.current?.select(),
        onStep: step,
        onEnter: () => picked && void close(picked),
        onEscape: () => (picked ? setPicked(null) : void close()),
        onClose: () => void close(),
    });

    return (
        <div className="rm-root sl-root">
            <header className="sl-top">
                <button type="button" className="rm-float rm-back" title={t("Back to the text (Ctrl+Shift+E)")} onClick={() => void close()}>
                    <IconClose size={13} /> {t("Close sheets")}
                </button>
                <div className="rm-float rm-title">
                    <h1>{t("Sheets of everything")}</h1>
                    {sheets && (
                        <p>
                            {tn(sheets.length, "{n} sheet", "{n} sheets")}
                            <span>·</span>
                            {tn(kinds.length, "{n} type", "{n} types")}
                        </p>
                    )}
                </div>
                <div className="sl-top-end">
                    <label className="rm-search sl-search">
                        <IconSearch size={14} />
                        <input
                            ref={search}
                            type="search"
                            value={query}
                            placeholder={t("Find in the sheets (Ctrl+F)")}
                            aria-label={t("Find in the sheets (Ctrl+F)")}
                            onChange={(e) => setQuery(e.target.value)}
                        />
                    </label>
                    <button type="button" className="rm-float sl-map" onClick={() => void toMap("everything")}>
                        <IconRelations size={15} /> {t("Map of everything")}
                    </button>
                </div>
            </header>

            <div className="sl-body">
                <TypeList
                    sheets={sheets ?? []}
                    kinds={kinds}
                    shown={shown}
                    orphans={orphans}
                    editable={editable}
                    onChoose={choose}
                    onAdd={addType}
                />
                <Gallery
                    kind={kind}
                    kinds={kinds}
                    all={ofKind}
                    list={sheets && list}
                    tag={tag}
                    onTag={setTag}
                    searching={query.trim() !== ""}
                    picked={picked}
                    editable={editable}
                    offer={editable && types.every((x) => x.id === "character" || x.id === "place")}
                    onPick={setPicked}
                    onOpen={(id) => void close(id)}
                    onCreate={async (id, name) => {
                        const made = await create(id, name);
                        if (made) setPicked(made);
                        return made !== null;
                    }}
                    onMap={kind && kind.id !== "other" ? () => void toMap(mapOf(kind.id)) : undefined}
                    onEditType={kind && kind.id !== "other" && editable ? () => editType(kind.id) : undefined}
                    onAddType={addType}
                />
                {sheet && (
                    <SheetDetails
                        key={`details-${sheet.id}-${reloadToken}`}
                        sheet={sheet}
                        binder={binder}
                        editable={editable}
                        flushRef={flushRef}
                        onSaved={onFields}
                        onError={onError}
                        onRefresh={onRefresh}
                        onLook={() => setProfile(sheet.id)}
                        onOpen={() => void close(sheet.id)}
                        onMap={() => void toMap(mapOf(sheet.kind), sheet.id)}
                        onGo={(id) => (sheets?.some((s) => s.id === id) ? setPicked(id) : void close(id))}
                        onClose={() => setPicked(null)}
                    />
                )}
            </div>

            {notice && (
                <div className="rm-float rm-notice" role="status">
                    {notice}
                </div>
            )}
            {editing && (
                <TypeDialog
                    key={editing.type.id}
                    type={editing.type}
                    isNew={editing.isNew}
                    sheets={sheets?.filter((s) => s.kind === editing.type.id).length ?? 0}
                    onDone={(id) => {
                        changed.current = true;
                        setEditing(null);
                        choose(id ?? ALL);
                    }}
                    onClose={() => setEditing(null)}
                />
            )}
            {dressed && (
                <SheetDialog
                    key={`look-${dressed.id}`}
                    sheet={dressed}
                    binder={binder}
                    onRefresh={onRefresh}
                    onOpenSheet={() => void close(dressed.id)}
                    onClose={() => setProfile(null)}
                    onError={onError}
                />
            )}
        </div>
    );
}
