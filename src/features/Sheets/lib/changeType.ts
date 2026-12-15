/// A sheet that becomes one of another type.

import type { Sheet } from "../../../shared/ipc";
import type { SheetKindInfo } from "./kinds";

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** It gets the fields of the new type and keeps every one with something
 *  written; the icon follows unless it is one that the user chose. */
export function changeType(sheet: Sheet, from: SheetKindInfo, to: SheetKindInfo, icon: string): { sheet: Sheet; icon?: string } {
    const written = (label: string) => sheet.fields.find((f) => same(f.label, label));
    const fields = to.fields.map(({ label }) => ({ label, value: written(label)?.value ?? "" }));
    const rest = sheet.fields.filter((f) => f.value.trim() && !to.fields.some((x) => same(x.label, f.label)));
    const follows = !icon || icon === from.docIcon || icon.startsWith("sheet:");
    return { sheet: { ...sheet, kind: to.id, fields: [...fields, ...rest] }, ...(follows ? { icon: to.docIcon } : {}) };
}
