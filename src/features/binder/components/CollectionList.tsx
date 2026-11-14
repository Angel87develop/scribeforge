/// The documents of the selected collection, shown in place of the tree. A
/// saved search lists whatever matches it now; a manual collection can be
/// edited from its items' context menu.

import type { Collection, DocumentMetaDto } from "../../../shared/ipc";
import { t } from "../../../shared/i18n";
import { IconDocument, IconFolder } from "../../../shared/ui/Icons";
import { LabelDot, StatusBadge } from "../../organization/OrgBadges";
import { DocIcon, isKnownIcon } from "../DocIcons";
import { isFolderKind } from "../binderTree";

interface Props {
    collection: Collection;
    items: DocumentMetaDto[];
    selectedId: string | null;
    onSelect: (id: string, kind: string) => void;
    onOpenMenu: (meta: DocumentMetaDto, x: number, y: number) => void;
}

export function CollectionList({ collection, items, selectedId, onSelect, onOpenMenu }: Props) {
    return (
        <div className="binder-tree collection-list">
            {items.length === 0 && (
                <div className="collection-empty">
                    {collection.kind === "search"
                        ? t("Nothing matches this search right now.")
                        : t("Empty. Right-click documents in the binder and choose Add to Collection.")}
                </div>
            )}
            {items.map((m) => (
                <div
                    key={m.id}
                    className={`binder-row${selectedId === m.id ? " selected" : ""}`}
                    style={{ paddingLeft: 8 }}
                    onClick={() => onSelect(m.id, m.kind)}
                    onContextMenu={(e) => {
                        e.preventDefault();
                        if (collection.kind === "manual") onOpenMenu(m, e.clientX, e.clientY);
                    }}
                >
                    {isKnownIcon(m.icon) ? (
                        <DocIcon id={m.icon} size={15} className="binder-icon" />
                    ) : isFolderKind(m.kind) ? (
                        <IconFolder size={15} className="binder-icon" />
                    ) : (
                        <IconDocument size={15} className="binder-icon" />
                    )}
                    <span className="binder-title">{m.title}</span>
                    <LabelDot name={m.labels[0]} />
                    <StatusBadge name={m.status} compact />
                    {m.word_count > 0 && <span className="binder-words">{t("{n}w", { n: m.word_count })}</span>}
                </div>
            ))}
        </div>
    );
}
