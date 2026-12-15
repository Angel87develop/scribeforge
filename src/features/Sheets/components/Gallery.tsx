/// The sheets of a type, or all of them, as cards.

import { useState } from "react";
import type { SheetDto } from "../../../shared/ipc";
import { t } from "../../../shared/i18n";
import { IconPlus, IconRelations } from "../../../shared/ui/Icons";
import { tagOf, type SheetKindInfo, type Tag } from "../lib/kinds";
import type { Preset } from "../lib/presets";
import { Emblem } from "./Emblem";
import { PresetChips } from "./Presets";
import { SheetCard } from "./SheetCard";

interface Props {
    /** Null when the sheets of every type are shown. */
    kind: SheetKindInfo | null;
    kinds: SheetKindInfo[];
    /** Before looking for anything. */
    all: SheetDto[];
    /** Null until loaded. */
    list: SheetDto[] | null;
    tag: string | null;
    onTag: (tag: string | null) => void;
    searching: boolean;
    picked: string | null;
    editable: boolean;
    /** Show the types ready to use: the user has none yet. */
    offer: boolean;
    onPick: (id: string) => void;
    onOpen: (id: string) => void;
    /** True when it was made. */
    onCreate: (kind: string, name: string) => Promise<boolean>;
    onMap?: () => void;
    onEditType?: () => void;
    onAddType: (preset: Preset | null) => void;
}

export function Gallery(p: Props) {
    const { kind, kinds, all, list, tag } = p;
    // Only the ones that some sheet has.
    const tags = new Map<string, Tag & { n: number }>();
    if (kind)
        for (const s of all) {
            const own = tagOf(s, kind);
            if (own) tags.set(own.id, { ...own, n: (tags.get(own.id)?.n ?? 0) + 1 });
        }

    return (
        <main className="sl-gallery">
            <header className="sl-gallery-head">
                {kind && (
                    <i style={{ color: kind.color }}>
                        <Emblem id={kind.icon} size={26} />
                    </i>
                )}
                <h2>{kind?.plural ?? t("All the sheets")}</h2>
                {p.onEditType && (
                    <button type="button" className="rm-button text" onClick={p.onEditType}>
                        {kind?.builtIn ? t("Edit fields…") : t("Edit type…")}
                    </button>
                )}
                {p.onMap && (
                    <button type="button" className="rm-button text sl-inline" onClick={p.onMap}>
                        <IconRelations size={14} /> {t("See on the map")}
                    </button>
                )}
            </header>

            {!kind && p.offer && !p.searching && (
                <section className="sl-offer">
                    <h3>{t("What else is there in your world?")}</h3>
                    <p className="sl-hint">
                        {t("Besides characters and places, anything can have its sheet, with its own fields and its own map. Choose what your story needs:")}
                    </p>
                    <PresetChips onPick={p.onAddType} />
                </section>
            )}

            {tags.size > 1 && (
                <div className="sl-tags" role="radiogroup" aria-label={t("Show only")}>
                    <button type="button" role="radio" aria-checked={tag === null} onClick={() => p.onTag(null)}>
                        {t("All")}
                    </button>
                    {[...tags.values()].map((x) => (
                        <button key={x.id} type="button" role="radio" aria-checked={tag === x.id} onClick={() => p.onTag(tag === x.id ? null : x.id)}>
                            <i style={{ background: x.color }} />
                            {x.name}
                            <small>{x.n}</small>
                        </button>
                    ))}
                </div>
            )}

            <div className="sl-cards">
                {p.editable && !p.searching && kind?.id !== "other" && <NewSheet key={kind?.id ?? "any"} kind={kind} kinds={kinds} onCreate={p.onCreate} />}
                {list?.map((s) => (
                    <SheetCard
                        key={s.id}
                        sheet={s}
                        kind={kind ?? kinds.find((k) => k.id === s.kind)}
                        showKind={!kind}
                        picked={s.id === p.picked}
                        onPick={() => p.onPick(s.id)}
                        onOpen={() => p.onOpen(s.id)}
                    />
                ))}
            </div>
            {list?.length === 0 && (p.searching || tag !== null) && <p className="sl-none">{t("No sheet says that.")}</p>}
        </main>
    );
}

interface NewProps {
    kind: SheetKindInfo | null;
    kinds: SheetKindInfo[];
    onCreate: (kind: string, name: string) => Promise<boolean>;
}

/** The first card: a name, and the sheet is there. */
function NewSheet({ kind, kinds, onCreate }: NewProps) {
    const [name, setName] = useState("");
    const [chosen, setChosen] = useState(kinds[0]?.id ?? "character");
    const label = kind ? t("New: {type}", { type: kind.name }) : t("New sheet");
    return (
        <form
            className="sl-new"
            onSubmit={async (e) => {
                e.preventDefault();
                if (name.trim() && (await onCreate(kind?.id ?? chosen, name))) setName("");
            }}
        >
            <span>{label}</span>
            <div>
                {!kind && (
                    <select value={chosen} aria-label={t("Type of sheet")} onChange={(e) => setChosen(e.target.value)}>
                        {kinds.map((k) => (
                            <option key={k.id} value={k.id}>
                                {k.name}
                            </option>
                        ))}
                    </select>
                )}
                <input type="text" value={name} placeholder={t("Name…")} aria-label={label} onChange={(e) => setName(e.target.value)} />
                <button type="submit" className="rm-button" title={t("Add")} aria-label={t("Add")} disabled={!name.trim()}>
                    <IconPlus size={15} />
                </button>
            </div>
        </form>
    );
}
