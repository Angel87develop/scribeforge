/// What the gallery shows, and in which order.

import type { SheetDto } from "../../../shared/ipc";
import { getLanguage } from "../../../shared/i18n";
import { levelOf, specOf, YES, type SheetKindInfo } from "./kinds";

/** The sheets of every type. */
export const ALL = "all";

/** Without accents or capitals. */
const plain = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** Every word is in the name or in what is written in the fields. */
export function matching(sheet: SheetDto, query: string): boolean {
    const words = plain(query).split(/\s+/).filter(Boolean);
    if (!words.length) return true;
    const text = plain([sheet.name, ...sheet.fields.map((f) => f.value)].join("\n"));
    return words.every((w) => text.includes(w));
}

/** By name, and by type first when there are several. */
export function inOrder(sheets: SheetDto[], kinds: SheetKindInfo[]): SheetDto[] {
    const order = new Map(kinds.map((k, i) => [k.id, i]));
    const at = (s: SheetDto) => order.get(s.kind) ?? kinds.length;
    const { compare } = new Intl.Collator(getLanguage(), { sensitivity: "base", numeric: true });
    return [...sheets].sort((a, b) => (kinds.length ? at(a) - at(b) : 0) || compare(a.name, b.name));
}

/** The first things written in a sheet, for its card: only text, and not what
 *  the tag already says. */
export function excerpt(sheet: SheetDto, kind: SheetKindInfo, tag: string | undefined): { label: string; value: string }[] {
    return sheet.fields
        .filter((f) => {
            const value = f.value.trim();
            if (!value || value === tag || value === YES) return false;
            return !(specOf(kind, f.label)?.kind === "level" && levelOf(value));
        })
        .slice(0, 2)
        .map((f) => ({ label: f.label, value: f.value.trim().replace(/\s+/g, " ") }));
}
