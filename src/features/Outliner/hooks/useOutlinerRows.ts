/// The rows of the outliner in tree order: word totals (including
/// subdocuments), collapsed branches, and the sort, which applies within each
/// level so the tree stays intact.

import { useMemo, useState } from "react";
import type { DocumentMetaDto } from "../../../shared/ipc";
import { COLUMNS, sortValue, type ColumnId, type Sort } from "../lib/outlinerColumns";

export interface OutlinerRow {
    meta: DocumentMetaDto;
    depth: number;
    hasChildren: boolean;
}

export function useOutlinerRows(rootId: string, binder: DocumentMetaDto[], statusOrder: string[]) {
    const [sort, setSort] = useState<Sort>(null);
    const [collapsed, setCollapsed] = useState<Set<string>>(new Set());

    // Word totals including subdocuments, for folders and parent documents.
    const totals = useMemo(() => {
        const byParent = new Map<string | null, DocumentMetaDto[]>();
        for (const d of binder) {
            const arr = byParent.get(d.parent) ?? [];
            arr.push(d);
            byParent.set(d.parent, arr);
        }
        const out = new Map<string, number>();
        const total = (d: DocumentMetaDto): number => {
            const cached = out.get(d.id);
            if (cached !== undefined) return cached;
            const sum = d.word_count + (byParent.get(d.id) ?? []).reduce((n, c) => n + total(c), 0);
            out.set(d.id, sum);
            return sum;
        };
        binder.forEach(total);
        return out;
    }, [binder]);

    const rows = useMemo(() => {
        const byParent = new Map<string | null, DocumentMetaDto[]>();
        for (const d of binder) {
            const arr = byParent.get(d.parent) ?? [];
            arr.push(d);
            byParent.set(d.parent, arr);
        }
        const out: OutlinerRow[] = [];
        const walk = (parent: string, depth: number) => {
            const kids = [...(byParent.get(parent) ?? [])].sort((a, b) => a.order - b.order);
            if (sort) {
                kids.sort((a, b) => {
                    const va = sortValue(a, sort.col, totals, statusOrder);
                    const vb = sortValue(b, sort.col, totals, statusOrder);
                    return (va < vb ? -1 : va > vb ? 1 : 0) * sort.dir;
                });
            }
            for (const d of kids) {
                const hasChildren = (byParent.get(d.id) ?? []).length > 0;
                out.push({ meta: d, depth, hasChildren });
                if (hasChildren && !collapsed.has(d.id)) walk(d.id, depth + 1);
            }
        };
        walk(rootId, 0);
        return out;
    }, [binder, rootId, sort, collapsed, totals, statusOrder]);

    /** Ascending, then descending, then back to binder order. */
    function toggleSort(col: ColumnId) {
        setSort((s) => {
            if (!s || s.col !== col) return { col, dir: 1 };
            if (s.dir === 1) return { col, dir: -1 };
            return null;
        });
    }

    function toggleCollapsed(id: string) {
        setCollapsed((c) => {
            const n = new Set(c);
            if (n.has(id)) n.delete(id);
            else n.add(id);
            return n;
        });
    }

    function expand(id: string) {
        setCollapsed((c) => {
            const n = new Set(c);
            n.delete(id);
            return n;
        });
    }

    const sortLabel = sort ? (COLUMNS.find((c) => c.id === sort.col)?.label ?? "") : "";

    return { rows, totals, sort, setSort, toggleSort, collapsed, toggleCollapsed, expand, sortLabel };
}
