/// The kinds of sheet of a project: characters, places and the types of the
/// user, with what is needed to show any of them the same way.

import { api, type FieldSpec, type MapAbout, type SheetDto, type SheetType } from "../../../shared/ipc";
import { t } from "../../../shared/i18n";
import { PALETTE } from "../../Characters/lib/palette";
import { findRole } from "../../Characters/lib/roles";
import { findPlaceType } from "../../Places/lib/placeTypes";
import { sheetIcon } from "../components/Emblem";
import { SHEET_ICONS, STARTING_FIELDS } from "../sheetTemplates";

export interface SheetKindInfo {
    id: string;
    /** In the language of the interface, or the words of the user. */
    name: string;
    plural: string;
    /** Id of its emblem. */
    icon: string;
    /** Id of the icon of its documents. */
    docIcon: string;
    color: string;
    fields: FieldSpec[];
    /** Characters and places: only their fields can be changed. */
    builtIn: boolean;
}

const plain = (labels: string[]): FieldSpec[] => labels.map((label) => ({ label: t(label), kind: "", options: [] }));

export function kindsOf(types: SheetType[]): SheetKindInfo[] {
    const fields = (id: "character" | "place") => types.find((x) => x.id === id)?.fields ?? plain(STARTING_FIELDS[id]);
    return [
        { id: "character", name: t("Character"), plural: t("Characters"), icon: "mask", docIcon: SHEET_ICONS.character, color: "#b5412a", fields: fields("character"), builtIn: true },
        { id: "place", name: t("Place"), plural: t("Places"), icon: "temple", docIcon: SHEET_ICONS.place, color: "#2c6aa8", fields: fields("place"), builtIn: true },
        ...types
            .filter((x) => x.id !== "character" && x.id !== "place")
            .map((x) => ({ ...x, docIcon: sheetIcon(x.icon, x.color), builtIn: false })),
    ];
}

/** One of the first two as it is in the project now, for what is not under the
 *  provider of the sheets. */
export async function currentKind(id: "character" | "place"): Promise<SheetKindInfo> {
    return kindsOf((await api.getSheets()).types).find((k) => k.id === id)!;
}

/** Sheets whose type was deleted. */
export const noKind = (): SheetKindInfo => ({
    id: "other",
    name: t("Sheet"),
    plural: t("Sheets without a type"),
    icon: "page",
    docIcon: sheetIcon("page", "#7a7266"),
    color: "#7a7266",
    fields: [],
    builtIn: true,
});

/** The map on which the sheets of a kind are. */
export const mapOf = (kind: string): MapAbout => (kind === "character" ? "characters" : kind === "place" ? "places" : kind === "other" ? "everything" : `type:${kind}`);

const sameLabel = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** How a field is written: what its type says of the one with that name. */
export const specOf = (kind: SheetKindInfo | undefined, label: string): FieldSpec | undefined => kind?.fields.find((f) => sameLabel(f.label, label));

export interface Tag {
    id: string;
    name: string;
    color: string;
}

/** The field that sorts the sheets of a type: the first with a list. */
export const sortingField = (kind: SheetKindInfo): FieldSpec | undefined => (kind.builtIn ? undefined : kind.fields.find((f) => f.kind === "choice" && f.options?.length));

/** A colour for each option, far from the one before. */
export const tagsOf = (field: FieldSpec | undefined): Tag[] => (field?.options ?? []).map((name, i) => ({ id: name, name, color: PALETTE[(i * 5 + 2) % PALETTE.length] }));

export const valueOf = (sheet: SheetDto, label: string | undefined): string => (label ? (sheet.fields.find((f) => sameLabel(f.label, label))?.value.trim() ?? "") : "");

/** What a sheet is among the others of its kind: "Protagonist", "Forest",
 *  "Weapon". */
export function tagOf(sheet: SheetDto, kind: SheetKindInfo): Tag | undefined {
    if (sheet.kind === "character" || sheet.kind === "place") {
        const found = sheet.kind === "character" ? findRole(sheet.tag) : findPlaceType(sheet.tag);
        return found && { id: found.id, name: t(found.name), color: found.color };
    }
    const field = sortingField(kind);
    const value = valueOf(sheet, field?.label);
    if (!value) return undefined;
    return tagsOf(field).find((x) => sameLabel(x.name, value)) ?? { id: value, name: value, color: "#7a7266" };
}

/** A value in words: yes or no and levels are kept as signs. */
export const YES = "✓";
export const LEVELS = [1, 2, 3, 4, 5];
export const levelOf = (value: string): number => Math.max(0, Math.min(LEVELS.length, parseInt(value, 10) || 0));
