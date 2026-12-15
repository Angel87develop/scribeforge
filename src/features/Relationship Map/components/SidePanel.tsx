/// The panel on the left: the cards, what is written on the map and the
/// documents of the binder. A click goes to each one, and dragging it puts it
/// somewhere on the map.

import { forwardRef, useMemo, useState, type ReactNode } from "react";
import type { DocumentMetaDto, MapItem, RelationshipMapDto } from "../../../shared/ipc";
import { getLanguage, t, tn } from "../../../shared/i18n";
import {
    IconChevronRight,
    IconDocument,
    IconEye,
    IconEyeOff,
    IconFolder,
    IconPlus,
    IconSearch,
} from "../../../shared/ui/Icons";
import { childrenOf, descendants, displayTitle, isFolderKind } from "../../Binder/binderTree";
import { DocIcon } from "../../Binder/DocIcons";
import { carry } from "../lib/follow";
import { NOTE_COLORS } from "../lib/items";
import { useSubject, type Card } from "../lib/subjects";
import { CardAvatar } from "./CardAvatar";

export type SideTab = "cast" | "notes" | "documents";

interface At {
    x: number;
    y: number;
}

interface Props {
    data: RelationshipMapDto;
    cards: Card[];
    binder: DocumentMetaDto[];
    editable: boolean;
    open: boolean;
    onOpen: (open: boolean) => void;
    tab: SideTab;
    onTab: (tab: SideTab) => void;
    /** Go to something that is on the map. */
    onGo: (id: string) => void;
    onHover: (id: string | null) => void;
    onHide: (id: string, hidden: boolean) => void;
    /** Put a card somewhere, in pixels of the window. */
    onPlace: (id: string, at: At) => void;
    onAddDocument: (id: string, at?: At) => void;
    /** True when the card was added. */
    onAddCard: (name: string, kind?: string) => Promise<boolean>;
    /** The kinds of card that there can be, when there are several. */
    kinds?: { id: string; name: string }[];
}

/** Without accents or capitals. */
const plain = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

export const SidePanel = forwardRef<HTMLInputElement, Props>(function SidePanel(props, search) {
    const { open, onOpen, tab, onTab } = props;
    const { words } = useSubject();
    const tabs: { id: SideTab; name: string }[] = [
        { id: "cast", name: t(words.cards) },
        { id: "notes", name: t("Notes") },
        { id: "documents", name: t("Chapters") },
    ];
    const [query, setQuery] = useState("");
    const wanted = plain(query.trim());
    const list = { ...props, matches: (text: string) => plain(text).includes(wanted), searching: wanted !== "" };
    const toggle = open ? t("Hide the panel") : t("Show the panel");

    return (
        <aside className={`rm-float rm-side${open ? "" : " closed"}`} aria-label={t(words.panel)}>
            <button
                type="button"
                className="rm-side-toggle"
                title={toggle}
                aria-label={toggle}
                aria-expanded={open}
                onClick={() => onOpen(!open)}
            >
                <IconChevronRight size={14} />
            </button>
            <div className="rm-side-body">
                <div className="rm-tabs" role="tablist">
                    {tabs.map(({ id, name }) => (
                        <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => onTab(id)}>
                            {name}
                        </button>
                    ))}
                </div>
                <label className="rm-search">
                    <IconSearch size={13} />
                    <input
                        ref={search}
                        type="search"
                        value={query}
                        placeholder={t("Find…")}
                        aria-label={t("Find…")}
                        onChange={(e) => setQuery(e.target.value)}
                        onKeyDown={(e) => {
                            if (e.key !== "Enter") return;
                            e.currentTarget.closest(".rm-side-body")?.querySelector<HTMLElement>("[data-row]")?.click();
                        }}
                    />
                </label>
                {tab === "cast" && <Cast {...list} />}
                {tab === "notes" && <Notes {...list} />}
                {tab === "documents" && <Documents {...list} />}
            </div>
        </aside>
    );
});

type ListProps = Props & { matches: (text: string) => boolean; searching: boolean };

function Cast(p: ListProps) {
    const { data, cards, editable, matches, searching, onGo, onHover, onHide, onPlace, onAddCard, kinds } = p;
    const { tags, words } = useSubject();
    const [draft, setDraft] = useState("");
    const [chosen, setChosen] = useState<string | undefined>();
    const kind = kinds?.find((k) => k.id === chosen)?.id ?? kinds?.[0]?.id;
    const counts = useMemo(() => {
        const n = new Map<string, number>();
        for (const r of data.relationships) for (const id of [r.from, r.to]) n.set(id, (n.get(id) ?? 0) + 1);
        return n;
    }, [data.relationships]);
    const sorted = useMemo(
        () =>
            [...cards].sort(
                (a, b) => (counts.get(b.id) ?? 0) - (counts.get(a.id) ?? 0) || a.name.localeCompare(b.name, getLanguage()),
            ),
        [cards, counts],
    );
    const rows = sorted.filter((c) => matches([c.name, ...c.aliases].join(" ")));

    return (
        <>
            <div className="rm-rows" onPointerLeave={() => onHover(null)}>
                {rows.map((c) => {
                    const hidden = !!data.map.characters[c.id]?.hidden;
                    const tag = tags.find((x) => x.id === c.tag);
                    const eye = hidden ? t("Show on the map") : t("Hide from the map");
                    return (
                        <div key={c.id} className={`rm-row${hidden ? " hidden" : ""}`} onPointerEnter={() => onHover(c.id)}>
                            <button
                                type="button"
                                data-row
                                onPointerDown={(e) => editable && carry(e, c.name, { drop: (x, y) => onPlace(c.id, { x, y }) })}
                                onClick={() => {
                                    if (hidden && editable) onHide(c.id, false);
                                    onGo(c.id);
                                }}
                            >
                                <CardAvatar card={c} size={30} />
                                <span className="rm-row-text">
                                    <b>{c.name}</b>
                                    <small>
                                        {tag && <i style={{ background: tag.color }} />}
                                        {tag && `${t(tag.name)} · `}
                                        {tn(counts.get(c.id) ?? 0, ...words.lineCount)}
                                    </small>
                                </span>
                            </button>
                            {editable && (
                                <button type="button" className="rm-row-eye" title={eye} aria-label={eye} onClick={() => onHide(c.id, !hidden)}>
                                    {hidden ? <IconEyeOff size={14} /> : <IconEye size={14} />}
                                </button>
                            )}
                        </div>
                    );
                })}
                {rows.length === 0 && (
                    <p className="rm-none">{searching ? t("Nothing found.") : t(words.noCards)}</p>
                )}
            </div>
            {editable && (
                <form
                    className="rm-add"
                    onSubmit={async (e) => {
                        e.preventDefault();
                        if (await onAddCard(draft, kind)) setDraft("");
                    }}
                >
                    {kinds && (
                        <select value={kind} aria-label={t(words.tag)} onChange={(e) => setChosen(e.target.value)}>
                            {kinds.map((k) => (
                                <option key={k.id} value={k.id}>
                                    {k.name}
                                </option>
                            ))}
                        </select>
                    )}
                    <input
                        type="text"
                        value={draft}
                        placeholder={t(words.add)}
                        aria-label={t(words.add)}
                        onChange={(e) => setDraft(e.target.value)}
                    />
                    <button type="submit" className="rm-button" title={t("Add")} aria-label={t("Add")} disabled={!draft.trim()}>
                        <IconPlus size={14} />
                    </button>
                </form>
            )}
        </>
    );
}

/** What an item says, for the list. */
function textOf(item: MapItem): string {
    switch (item.kind) {
        case "note":
        case "text":
        case "shape":
            return item.text.trim();
        case "quote":
            return [item.text, item.author].filter(Boolean).join(" — ");
        case "tasks":
            return [item.title, ...item.tasks.map((x) => x.text)].filter(Boolean).join(" · ");
        case "palette":
            return item.title;
        default:
            return "";
    }
}

function Notes({ data, matches, searching, onGo, onHover }: ListProps) {
    const rows = [...data.map.items]
        .reverse()
        .map((item) => ({ item, text: textOf(item) }))
        .filter((r) => r.text && matches(r.text));
    return (
        <div className="rm-rows" onPointerLeave={() => onHover(null)}>
            {rows.map(({ item, text }) => {
                const color = item.kind === "note" ? item.color || NOTE_COLORS[6] : "color" in item ? item.color : "";
                return (
                    <div key={item.id} className="rm-row" onPointerEnter={() => onHover(item.id)}>
                        <button type="button" data-row onClick={() => onGo(item.id)}>
                            <i className="rm-row-chip" style={{ background: color || undefined }} />
                            <span className="rm-row-note">{text}</span>
                        </button>
                    </div>
                );
            })}
            {rows.length === 0 && (
                <p className="rm-none">
                    {searching ? t("Nothing found.") : t("The notes, quotes and lists you add to the map are listed here.")}
                </p>
            )}
        </div>
    );
}

function Documents({ data, binder, editable, matches, searching, onGo, onHover, onAddDocument }: ListProps) {
    const { sheet } = useSubject();
    const rows = useMemo(() => {
        const roots = childrenOf(binder, null).filter((d) => d.kind === "draft_root" || d.kind === "research_root");
        return roots.flatMap((root) =>
            descendants(binder, root.id).filter(({ meta }) => (sheet ? meta.sheet_kind !== sheet : !meta.sheet_kind) && !meta.in_trash),
        );
    }, [binder, sheet]);
    const onMap = new Map(data.map.items.flatMap((i) => (i.kind === "document" ? [[i.document, i.id] as const] : [])));
    const shown = searching ? rows.filter((r) => matches(`${r.meta.title} ${r.meta.synopsis}`)) : rows;

    return (
        <div className="rm-rows" onPointerLeave={() => onHover(null)}>
            {shown.map(({ meta, depth }) => {
                const there = onMap.get(meta.id);
                let icon: ReactNode = isFolderKind(meta.kind) ? <IconFolder size={14} /> : <IconDocument size={14} />;
                if (meta.icon) icon = <DocIcon id={meta.icon} size={14} />;
                return (
                    <div key={meta.id} className="rm-row document" onPointerEnter={() => onHover(there ?? null)}>
                        <button
                            type="button"
                            data-row
                            disabled={!editable && !there}
                            title={there ? t("It is on the map") : t("Add to the map")}
                            style={{ paddingLeft: 8 + (searching ? 0 : depth * 13) }}
                            onPointerDown={(e) =>
                                editable && carry(e, displayTitle(meta), { drop: (x, y) => onAddDocument(meta.id, { x, y }) })
                            }
                            onClick={() => (there ? onGo(there) : onAddDocument(meta.id))}
                        >
                            {icon}
                            <span className="rm-row-title">{displayTitle(meta)}</span>
                            {there && <i className="rm-row-dot" />}
                        </button>
                    </div>
                );
            })}
            {shown.length === 0 && <p className="rm-none">{t("Nothing found.")}</p>}
        </div>
    );
}
