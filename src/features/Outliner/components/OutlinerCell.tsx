/// One cell of an outliner row. Each column has its own display and its own
/// way of being edited: text in place, a status or label picked from the
/// project's definitions, or read-only numbers and dates.

import { api, type DocumentMetaDto } from "../../../shared/ipc";
import { getLanguage, t } from "../../../shared/i18n";
import { IconChevronDown, IconChevronRight, IconDocument, IconFolder, IconOpen } from "../../../shared/ui/Icons";
import { LabelChip, LabelSelect, StatusBadge, StatusSelect } from "../../organization/OrgBadges";
import { displayTitle, isFolderKind } from "../../binder/binderTree";
import { DocIcon, isKnownIcon } from "../../binder/DocIcons";
import { formatDate, type ColumnId } from "../lib/outlinerColumns";
import { CellInput } from "./CellInput";

type Patch = Parameters<typeof api.updateDocument>[0];

interface Props {
    d: DocumentMetaDto;
    col: ColumnId;
    depth: number;
    hasChildren: boolean;
    collapsed: boolean;
    isEditing: boolean;
    /** Words including subdocuments. */
    total: number;
    onToggleCollapsed: () => void;
    onStartEdit: () => void;
    onCancelEdit: () => void;
    onSave: (patch: Patch) => void;
    onOpen: () => void;
}

export function OutlinerCell(p: Props) {
    const { d, col, isEditing } = p;
    switch (col) {
        case "title":
            return <TitleCell {...p} />;
        case "synopsis":
            return (
                <div className="outliner-cell outliner-synopsis" onDoubleClick={p.onStartEdit}>
                    {isEditing ? (
                        <CellInput
                            multiline
                            initial={d.synopsis}
                            onCommit={(v) => (v !== d.synopsis ? p.onSave({ id: d.id, synopsis: v }) : p.onCancelEdit())}
                            onCancel={p.onCancelEdit}
                        />
                    ) : (
                        <span className={d.synopsis ? "" : "outliner-muted"}>{d.synopsis || t("Double-click to add a synopsis")}</span>
                    )}
                </div>
            );
        case "status":
            return (
                <div className="outliner-cell outliner-status">
                    <StatusBadge name={d.status} compact />
                    <StatusSelect className="outliner-select" value={d.status} onChange={(v) => p.onSave({ id: d.id, status: v })} />
                </div>
            );
        case "label":
            return (
                <div className="outliner-cell" onDoubleClick={p.onStartEdit}>
                    {isEditing ? (
                        <LabelSelect
                            className="outliner-select"
                            value={d.labels[0] ?? ""}
                            onChange={(v) => p.onSave({ id: d.id, labels: [v.trim(), ...d.labels.slice(1)] })}
                        />
                    ) : d.labels[0] ? (
                        <LabelChip name={d.labels[0]} />
                    ) : (
                        <span className="outliner-muted">—</span>
                    )}
                </div>
            );
        case "keywords":
            return (
                <div className="outliner-cell" onDoubleClick={p.onStartEdit}>
                    {isEditing ? (
                        <CellInput
                            initial={d.labels.slice(1).join(", ")}
                            onCommit={(v) =>
                                p.onSave({
                                    id: d.id,
                                    labels: [d.labels[0] ?? "", ...v.split(",").map((k) => k.trim()).filter(Boolean)],
                                })
                            }
                            onCancel={p.onCancelEdit}
                        />
                    ) : (
                        <span className={d.labels.length > 1 ? "" : "outliner-muted"}>{d.labels.slice(1).join(", ") || "—"}</span>
                    )}
                </div>
            );
        case "words":
            return (
                <div
                    className="outliner-cell outliner-num"
                    title={p.total !== d.word_count ? t("{n} in this item", { n: d.word_count }) : undefined}
                >
                    {p.total.toLocaleString(getLanguage())}
                </div>
            );
        case "created":
            return <div className="outliner-cell outliner-muted">{formatDate(d.created_at)}</div>;
        case "modified":
            return <div className="outliner-cell outliner-muted">{formatDate(d.modified_at)}</div>;
    }
}

/** The title column: the tree's chevron, the icon, the title, and the open button. */
function TitleCell({ d, depth, hasChildren, collapsed, isEditing, onToggleCollapsed, onStartEdit, onCancelEdit, onSave, onOpen }: Props) {
    const folder = isFolderKind(d.kind);
    return (
        <div className="outliner-cell outliner-title" style={{ paddingLeft: 6 + depth * 18 }}>
            {hasChildren ? (
                <button
                    type="button"
                    className="outliner-chevron"
                    onClick={(e) => {
                        e.stopPropagation();
                        onToggleCollapsed();
                    }}
                >
                    {collapsed ? <IconChevronRight size={12} /> : <IconChevronDown size={12} />}
                </button>
            ) : (
                <span className="outliner-chevron-spacer" />
            )}
            <span className="outliner-icon" title={t("Double-click to open")} onDoubleClick={onOpen}>
                {isKnownIcon(d.icon) ? <DocIcon id={d.icon} size={14} /> : folder ? <IconFolder size={14} /> : <IconDocument size={14} />}
            </span>
            {isEditing ? (
                <CellInput
                    initial={d.title}
                    onCommit={(v) => {
                        if (v.trim() && v.trim() !== d.title) onSave({ id: d.id, title: v.trim() });
                        else onCancelEdit();
                    }}
                    onCancel={onCancelEdit}
                />
            ) : (
                <span className="outliner-text" onDoubleClick={onStartEdit}>
                    {displayTitle(d)}
                </span>
            )}
            <button
                type="button"
                className="outliner-open"
                title={t("Open")}
                onClick={(e) => {
                    e.stopPropagation();
                    onOpen();
                }}
            >
                <IconOpen size={12} />
            </button>
        </div>
    );
}
