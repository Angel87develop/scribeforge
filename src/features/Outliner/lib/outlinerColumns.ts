/// The outliner's columns: which exist, which are shown (remembered), how
/// they sort, and how dates read.

import type { DocumentMetaDto } from "../../../shared/ipc";
import { getLanguage } from "../../../shared/i18n";

export const COLUMNS_KEY = "sf.outliner.columns";

export type ColumnId = "title" | "synopsis" | "status" | "label" | "keywords" | "words" | "created" | "modified";

export interface ColumnDef {
    id: ColumnId;
    label: string;
    width: string;
}

export const COLUMNS: ColumnDef[] = [
    { id: "title", label: "Title", width: "minmax(180px, 1.3fr)" },
    { id: "synopsis", label: "Synopsis", width: "minmax(200px, 2fr)" },
    { id: "status", label: "Status", width: "120px" },
    { id: "label", label: "Label", width: "110px" },
    { id: "keywords", label: "Keywords", width: "140px" },
    { id: "words", label: "Words", width: "80px" },
    { id: "created", label: "Created", width: "110px" },
    { id: "modified", label: "Modified", width: "110px" },
];

export const DEFAULT_COLUMNS: ColumnId[] = ["title", "synopsis", "status", "label", "words"];

export type Sort = { col: ColumnId; dir: 1 | -1 } | null;

export function loadColumns(): ColumnId[] {
    try {
        const raw = localStorage.getItem(COLUMNS_KEY);
        if (raw) {
            const ids = JSON.parse(raw) as string[];
            const valid = COLUMNS.map((c) => c.id).filter((id) => ids.includes(id));
            if (!valid.includes("title")) valid.unshift("title");
            return valid;
        }
    } catch {
        // Fall back to the defaults below.
    }
    return DEFAULT_COLUMNS;
}

export function sortValue(
    d: DocumentMetaDto,
    col: ColumnId,
    totals: Map<string, number>,
    statusOrder: string[],
): string | number {
    switch (col) {
        case "title":
            return d.title.toLowerCase();
        case "synopsis":
            return d.synopsis.toLowerCase();
        case "status":
            return statusOrder.indexOf(d.status) >= 0 ? statusOrder.indexOf(d.status) : 99;
        case "label":
            return (d.labels[0] ?? "").toLowerCase();
        case "keywords":
            return d.labels.slice(1).join(", ").toLowerCase();
        case "words":
            return totals.get(d.id) ?? d.word_count;
        case "created":
            return d.created_at;
        case "modified":
            return d.modified_at;
    }
}

export function formatDate(iso: string): string {
    const d = new Date(iso);
    return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString(getLanguage());
}
