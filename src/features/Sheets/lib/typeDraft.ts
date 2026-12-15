/// The fields of a type while they are being changed in its dialog.

import type { FieldKind, FieldSpec } from "../../../shared/ipc";

export interface DraftField {
    /** Only to tell the rows apart. */
    key: number;
    label: string;
    kind: FieldKind;
    /** As it is typed, with commas between them. */
    options: string;
    /** The name it had when the dialog was opened; null for a new one. */
    was: string | null;
}

let keys = 0;

export const draftOf = (fields: FieldSpec[]): DraftField[] =>
    fields.map((f) => ({ key: ++keys, label: f.label, kind: f.kind ?? "", options: (f.options ?? []).join(", "), was: f.label }));

export const emptyField = (): DraftField => ({ key: ++keys, label: "", kind: "", options: "", was: null });

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

const optionsOf = (text: string): string[] => [...new Set(text.split(",").map((o) => o.trim()).filter(Boolean))];

/** What to store, and what became of the fields that there were. */
export function resultOf(draft: DraftField[], before: FieldSpec[]): { fields: FieldSpec[]; renamed: [string, string][]; removed: string[] } {
    const kept = draft.filter((f) => f.label.trim());
    return {
        fields: kept.map((f) => ({ label: f.label.trim(), kind: f.kind, options: f.kind === "choice" ? optionsOf(f.options) : [] })),
        renamed: kept.filter((f) => f.was !== null && f.was !== f.label.trim()).map((f) => [f.was!, f.label.trim()]),
        removed: before.map((f) => f.label).filter((label) => !kept.some((f) => f.was === label || same(f.label, label))),
    };
}
