/// Outliner: the contents of a folder (or a document with subdocuments) as a
/// table, one row per binder item, indented by depth.
///
/// - Columns: Title, Synopsis, Status, Label, Keywords, Words, Created and
///   Modified. Title is always shown; the rest can be switched on and off
///   from the Columns menu. The choice is remembered.
/// - Click a column header to sort (ascending, descending, off). Sorting
///   applies within each level, so the tree stays intact; it only changes
///   what you see, never the binder order.
/// - Title, synopsis, status, label and keywords are edited in place. Status
///   and label are picked from the project's definitions and shown in their
///   colours.
/// - Drag rows to reorder them or to drop one inside another, with the same
///   rules as the binder. Dragging is off while a sort is active.
/// - Double-click a row's icon (or the open button) to open it.
///
/// This folder holds everything the outliner needs:
/// - `hooks/`: rows and sorting, drag and drop.
/// - `components/`: the cell, its text box, and the Columns menu.
/// - `lib/`: the column definitions and sorting values.

import { useEffect, useMemo, useState } from "react";
import { api, type DocumentMetaDto } from "../../shared/ipc";
import { t, tn } from "../../shared/i18n";
import { IconChevronDown, IconPlus } from "../../shared/ui/Icons";
import { useOrganization } from "../organization/organization";
import { isRootKind } from "../binder/binderTree";
import "./outliner.css";
import { COLUMNS, COLUMNS_KEY, loadColumns, type ColumnId } from "./lib/outlinerColumns";
import { useOutlinerRows } from "./hooks/useOutlinerRows";
import { useOutlinerDrag } from "./hooks/useOutlinerDrag";
import { OutlinerCell } from "./components/OutlinerCell";
import { ColumnsMenu } from "./components/ColumnsMenu";

interface Props {
    rootId: string;
    binder: DocumentMetaDto[];
    onOpenDocument: (id: string, kind: string) => void;
    onRefresh: () => void;
    onError: (msg: string) => void;
}

type Patch = Parameters<typeof api.updateDocument>[0];

export function Outliner({ rootId, binder, onOpenDocument, onRefresh, onError }: Props) {
    const { statuses } = useOrganization();
    const statusOrder = useMemo(() => statuses.map((s) => s.name), [statuses]);
    const [columns, setColumns] = useState<ColumnId[]>(loadColumns);
    const [columnsMenu, setColumnsMenu] = useState(false);
    const [selected, setSelected] = useState<string | null>(null);
    const [editing, setEditing] = useState<{ id: string; col: ColumnId } | null>(null);

    const { rows, totals, sort, setSort, toggleSort, collapsed, toggleCollapsed, expand, sortLabel } = useOutlinerRows(
        rootId,
        binder,
        statusOrder,
    );
    const { dropHint, rowProps } = useOutlinerDrag({ binder, onExpand: expand, onRefresh, onError });

    useEffect(() => {
        localStorage.setItem(COLUMNS_KEY, JSON.stringify(columns));
    }, [columns]);

    const shown = COLUMNS.filter((c) => columns.includes(c.id));
    const grid = shown.map((c) => c.width).join(" ");

    async function save(id: string, patch: Patch) {
        setEditing(null);
        try {
            await api.updateDocument({ ...patch, id });
            onRefresh();
        } catch (e) {
            onError(String(e));
        }
    }

    async function addDocument() {
        try {
            await api.createDocument(rootId, "document");
            onRefresh();
        } catch (e) {
            onError(String(e));
        }
    }

    const totalWords = totals.get(rootId) ?? 0;

    return (
        <div className="outliner-root" onClick={() => setColumnsMenu(false)}>
            <div className="outliner-toolbar">
                <button type="button" className="split-tb-btn" onClick={addDocument} title={t("New document here")}>
                    <IconPlus size={12} /> {t("New")}
                </button>
                {sort && (
                    <span className="outliner-hint">
                        {t("Sorted by {column} (display only; drag is off).", { column: t(sortLabel).toLowerCase() })}{" "}
                        <button type="button" className="outliner-link" onClick={() => setSort(null)}>
                            {t("Back to binder order")}
                        </button>
                    </span>
                )}
                <span className="spacer" />
                <div className="outliner-columns-wrap" onClick={(e) => e.stopPropagation()}>
                    <button type="button" className="split-tb-btn" onClick={() => setColumnsMenu((v) => !v)}>
                        {t("Columns")} <IconChevronDown size={11} />
                    </button>
                    {columnsMenu && <ColumnsMenu columns={columns} onChange={setColumns} />}
                </div>
            </div>

            <div className="outliner-table">
                <div className="outliner-header" style={{ gridTemplateColumns: grid }}>
                    {shown.map((c) => (
                        <button
                            key={c.id}
                            type="button"
                            className={`outliner-th${sort?.col === c.id ? " sorted" : ""}`}
                            onClick={() => toggleSort(c.id)}
                            title={t("Click to sort")}
                        >
                            {t(c.label)}
                            {sort?.col === c.id && <span className="outliner-sort">{sort.dir === 1 ? "▲" : "▼"}</span>}
                        </button>
                    ))}
                </div>
                {rows.length === 0 && <div className="outliner-empty">{t("Nothing here yet.")}</div>}
                {rows.map(({ meta: d, depth, hasChildren }) => {
                    const hint = dropHint?.id === d.id ? ` drop-${dropHint.zone}` : "";
                    const drag = rowProps(d.id, !sort && !isRootKind(d.kind) && !editing);
                    return (
                        <div
                            key={d.id}
                            className={`outliner-row${selected === d.id ? " selected" : ""}${hint}`}
                            style={{ gridTemplateColumns: grid }}
                            onClick={() => setSelected(d.id)}
                            {...drag}
                        >
                            {shown.map((c) => (
                                <div key={c.id} className="outliner-td">
                                    <OutlinerCell
                                        d={d}
                                        col={c.id}
                                        depth={depth}
                                        hasChildren={hasChildren}
                                        collapsed={collapsed.has(d.id)}
                                        isEditing={editing?.id === d.id && editing.col === c.id}
                                        total={totals.get(d.id) ?? d.word_count}
                                        onToggleCollapsed={() => toggleCollapsed(d.id)}
                                        onStartEdit={() => setEditing({ id: d.id, col: c.id })}
                                        onCancelEdit={() => setEditing(null)}
                                        onSave={(patch) => save(d.id, patch)}
                                        onOpen={() => onOpenDocument(d.id, d.kind)}
                                    />
                                </div>
                            ))}
                        </div>
                    );
                })}
            </div>
            <div className="outliner-footer">
                {tn(rows.length, "{n} item", "{n} items")} · {tn(totalWords, "{n} word", "{n} words")}
            </div>
        </div>
    );
}
