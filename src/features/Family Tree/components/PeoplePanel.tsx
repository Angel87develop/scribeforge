/// The panel on the left: the characters, first the ones of the tree and then
/// those whose family is not known. Dragging one over a card joins them.

import { forwardRef, useEffect, useMemo, useRef, useState } from "react";
import { getLanguage, t } from "../../../shared/i18n";
import type { CharacterDto } from "../../../shared/ipc";
import { IconChevronRight, IconPlus, IconSearch } from "../../../shared/ui/Icons";
import { CharacterAvatar } from "../../Characters/components/CharacterAvatar";
import type { Kinfolk } from "../lib/family";
import type { Kin } from "../lib/kin";
import { childrenOf, parentsOf, partnersOf } from "../lib/views";

interface Props {
    characters: CharacterDto[];
    folk: Kinfolk;
    kin: Kin;
    selected: string | null;
    editable: boolean;
    open: boolean;
    onOpen: (open: boolean) => void;
    onGo: (id: string) => void;
    onHover: (id: string | null) => void;
    /** The button went down on somebody: a drag may begin. */
    onGrab: (e: React.PointerEvent, id: string) => void;
    onCreate: (name: string) => Promise<string | null>;
}

const plain = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

export const PeoplePanel = forwardRef<HTMLInputElement, Props>(function PeoplePanel(p, search) {
    const { characters, folk, kin, selected, editable, open, onOpen, onGo } = p;
    const [query, setQuery] = useState("");
    const [draft, setDraft] = useState("");
    const wanted = plain(query.trim());
    const groups = useMemo(() => {
        const inTree = new Set(folk.people);
        const sorted = [...characters].sort((a, b) => a.name.localeCompare(b.name, getLanguage()));
        return [
            { name: t("In the tree"), list: sorted.filter((c) => inTree.has(c.id)) },
            { name: t("Without family yet"), list: sorted.filter((c) => !inTree.has(c.id)) },
        ];
    }, [characters, folk.people]);
    const names = useMemo(() => new Map(characters.map((c) => [c.id, c.name])), [characters]);
    const listed = useMemo(() => new Intl.ListFormat(getLanguage(), { type: "conjunction" }), []);

    /** Who they are, in a few words. */
    const about = (id: string) => {
        if (selected && selected !== id) return kin.name(id, selected) ?? "";
        const named = (ids: string[]) => listed.format(ids.flatMap((x) => names.get(x) ?? []));
        const [parents, partners, children] = [parentsOf(folk, id), partnersOf(folk, id), childrenOf(folk, id)].map(named);
        if (parents) return t("Child of {names}", { names: parents });
        if (partners) return t("With {names}", { names: partners });
        return children && t("Parent of {names}", { names: children });
    };
    const rows = useRef<HTMLDivElement>(null);
    useEffect(() => {
        rows.current?.querySelector(".ft-selected")?.scrollIntoView({ block: "nearest" });
    }, [selected, characters]);

    const toggle = open ? t("Hide the panel") : t("Show the panel");
    const shown = groups.map((g) => ({ ...g, list: g.list.filter((c) => plain([c.name, ...c.aliases].join(" ")).includes(wanted)) })).filter((g) => g.list.length);

    return (
        <aside className={`rm-float rm-side${open ? "" : " closed"}`} aria-label={t("Characters")}>
            <button type="button" className="rm-side-toggle" title={toggle} aria-label={toggle} aria-expanded={open} onClick={() => onOpen(!open)}>
                <IconChevronRight size={14} />
            </button>
            <div className="rm-side-body">
                <label className="rm-search">
                    <IconSearch size={13} />
                    <input
                        ref={search}
                        type="search"
                        value={query}
                        placeholder={t("Find…")}
                        aria-label={t("Find…")}
                        onChange={(e) => setQuery(e.target.value)}
                        onKeyDown={(e) => e.key === "Enter" && shown[0] && onGo(shown[0].list[0].id)}
                    />
                </label>
                <div ref={rows} className="rm-rows" onPointerLeave={() => p.onHover(null)}>
                    {shown.map((g) => (
                        <section key={g.name}>
                            <h3 className="ft-group">
                                {g.name} <small>{g.list.length}</small>
                            </h3>
                            {g.list.map((c) => (
                                <div key={c.id} className={`rm-row${c.id === selected ? " ft-selected" : ""}`} onPointerEnter={() => p.onHover(c.id)}>
                                    <button type="button" data-row onPointerDown={(e) => editable && p.onGrab(e, c.id)} onClick={() => onGo(c.id)}>
                                        <CharacterAvatar character={c} size={30} />
                                        <span className="rm-row-text">
                                            <b>{c.name}</b>
                                            <small>{about(c.id)}</small>
                                        </span>
                                    </button>
                                </div>
                            ))}
                        </section>
                    ))}
                    {!shown.length && <p className="rm-none">{wanted ? t("Nothing found.") : t("There are no characters yet. Add the first one below.")}</p>}
                </div>
                {editable && (
                    <form
                        className="rm-add"
                        onSubmit={async (e) => {
                            e.preventDefault();
                            const id = await p.onCreate(draft);
                            if (!id) return;
                            setDraft("");
                            onGo(id);
                        }}
                    >
                        <input type="text" value={draft} placeholder={t("Add a character…")} aria-label={t("Add a character…")} onChange={(e) => setDraft(e.target.value)} />
                        <button type="submit" className="rm-button" title={t("Add")} aria-label={t("Add")} disabled={!draft.trim()}>
                            <IconPlus size={14} />
                        </button>
                    </form>
                )}
            </div>
        </aside>
    );
});
