/// The tabs above the binder: "Binder" first, then one per collection, and a
/// "+" button. Double-click or right-click a collection to edit or move it.

import type { Collection } from "../../../shared/ipc";
import { t } from "../../../shared/i18n";
import { IconPlus, IconSearch } from "../../../shared/ui/Icons";

interface Props {
    collections: Collection[];
    active: Collection | null;
    onChoose: (id: string | null) => void;
    onEdit: (collection: Collection) => void;
    onContextMenu: (collection: Collection, x: number, y: number) => void;
    onAdd: (x: number, y: number) => void;
}

export function CollectionTabs({ collections, active, onChoose, onEdit, onContextMenu, onAdd }: Props) {
    return (
        <div className="collection-tabs" role="tablist" aria-label={t("Binder and collections")}>
            <button
                type="button"
                role="tab"
                aria-selected={!active}
                className={`collection-tab${!active ? " active" : ""}`}
                onClick={() => onChoose(null)}
            >
                {t("Binder")}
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
        </div>
    );
}
