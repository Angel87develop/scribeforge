/// The tabs above the binder: "Binder" and "Characters" first, then one tab
/// per collection and a "+" button. Double-click or right-click a collection
/// to edit or move it. After the tabs, a button with its icon for each map:
/// those open the map over the workspace instead of changing the list.
///
/// The row wraps rather than scrolling, so every tab stays in sight.

import type { AnyMap, Collection } from "../../../shared/ipc";
import { t } from "../../../shared/i18n";
import { IconPlaceMap, IconPlus, IconRelations, IconSearch, IconSheets } from "../../../shared/ui/Icons";
import { CHARACTERS_TAB } from "../hooks/useCollections";

interface Props {
    collections: Collection[];
    active: Collection | null;
    charactersOpen: boolean;
    onChoose: (id: string | null) => void;
    onOpenMap: (about: AnyMap) => void;
    onEdit: (collection: Collection) => void;
    onContextMenu: (collection: Collection, x: number, y: number) => void;
    onAdd: (x: number, y: number) => void;
}

export function CollectionTabs({
    collections,
    active,
    charactersOpen,
    onChoose,
    onOpenMap,
    onEdit,
    onContextMenu,
    onAdd,
}: Props) {
    const treeOpen = !active && !charactersOpen;
    return (
        <div
            className="collection-tabs"
            role="tablist"
            aria-label={t("Binder and collections")}
        >
            <button
                type="button"
                role="tab"
                aria-selected={treeOpen}
                className={`collection-tab${treeOpen ? " active" : ""}`}
                onClick={() => onChoose(null)}
            >
                {t("Binder")}
            </button>
            <button
                type="button"
                role="tab"
                aria-selected={charactersOpen}
                className={`collection-tab${charactersOpen ? " active" : ""}`}
                onClick={() => onChoose(CHARACTERS_TAB)}
            >
                {t("Characters")}
            </button>
            {collections.map((c) => (
                <button
                    key={c.id}
                    type="button"
                    role="tab"
                    aria-selected={active?.id === c.id}
                    className={`collection-tab${active?.id === c.id ? " active" : ""}`}
                    title={c.kind === "search" ? t("{name} (saved search)", { name: c.name }) : c.name}
                    onClick={() => onChoose(c.id)}
                    onDoubleClick={() => onEdit(c)}
                    onContextMenu={(e) => {
                        e.preventDefault();
                        onContextMenu(c, e.clientX, e.clientY);
                    }}
                >
                    {c.color && <span className="label-dot" style={{ background: c.color }} />}
                    {c.kind === "search" && <IconSearch size={11} />}
                    {c.name}
                </button>
            ))}
            <button
                type="button"
                className="collection-tab add"
                title={t("New collection or saved search")}
                aria-label={t("New collection or saved search")}
                onClick={(e) => {
                    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
                    onAdd(r.left, r.bottom + 2);
                }}
            >
                <IconPlus size={12} />
            </button>
            <span className="collection-maps">
                <button
                    type="button"
                    className="collection-map"
                    title={t("Relationship Map (Ctrl+Shift+G)")}
                    onClick={() => onOpenMap("characters")}
                >
                    <IconRelations size={12} />
                    {t("Relations")}
                </button>
                <button type="button" className="collection-map" title={t("Place Map (Ctrl+Shift+K)")} onClick={() => onOpenMap("places")}>
                    <IconPlaceMap size={12} />
                    {t("Places")}
                </button>
                <button
                    type="button"
                    className="collection-map"
                    title={t("Sheets of Everything (Ctrl+Shift+E)")}
                    onClick={() => onOpenMap("library")}
                >
                    <IconSheets size={12} />
                    {t("Sheets")}
                </button>
            </span>
        </div>
    );
}
