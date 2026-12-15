/// Starting fields for character and place sheets, and helpers that create
/// a sheet document or add a sheet to an existing one.
///
/// Field names and the new document's title are written in the interface
/// language at the moment the sheet is created; after that they are the
/// user's text. The label stays in English because it must match the label
/// defined in the project.

import { api, type DocumentMetaDto, type Sheet } from "../../shared/ipc";
import { t } from "../../shared/i18n";
import type { SheetKindInfo } from "./lib/kinds";

type BuiltIn = "character" | "place";

/** While the user has not changed them. */
export const STARTING_FIELDS: Record<BuiltIn, string[]> = {
    character: [
        "Full name",
        "Age",
        "Role in the story",
        "Appearance",
        "Personality",
        "Traits and habits",
        "Wants",
        "Fears",
        "Backstory",
    ],
    place: ["Type", "Where", "Description", "Atmosphere", "Sounds and smells", "Who goes there", "Why it matters"],
};

const SHEET_LABELS: Record<string, string | undefined> = { character: "Character", place: "Location" };
export const SHEET_ICONS: Record<BuiltIn, string> = { character: "character:sheet", place: "location:sheet" };

export const sheetTemplate = (kind: SheetKindInfo): Sheet => ({
    kind: kind.id,
    fields: kind.fields.map(({ label }) => ({ label, value: "" })),
    relations: [],
});

/** Give an existing document a sheet (and the matching icon and label). */
export async function addSheet(meta: DocumentMetaDto, kind: SheetKindInfo) {
    const label = SHEET_LABELS[kind.id];
    await api.updateDocument({
        id: meta.id,
        sheet: sheetTemplate(kind),
        icon: meta.icon || kind.docIcon,
        labels: meta.labels[0] || !label ? meta.labels : [label, ...meta.labels.slice(1)],
    });
}

const newTitle = (kind: SheetKindInfo): string =>
    kind.id === "character" ? t("New Character") : kind.id === "place" ? t("New Place") : t("{type} without a name", { type: kind.name });

/** Create a new sheet document under `parent`, with a default title unless
 *  one is given. Returns its id. */
export async function createSheet(binder: DocumentMetaDto[], parent: string, kind: SheetKindInfo, title = newTitle(kind)): Promise<string> {
    const p = binder.find((d) => d.id === parent);
    const inResearch = p?.kind === "research_root" || p?.kind === "research" || isUnderResearch(binder, parent);
    const meta = await api.createDocument(parent, inResearch ? "research" : "document", title);
    await addSheet(meta, kind);
    return meta.id;
}

function isUnderResearch(binder: DocumentMetaDto[], id: string): boolean {
    const byId = new Map(binder.map((d) => [d.id, d]));
    let cur = byId.get(id);
    while (cur) {
        if (cur.kind === "research_root") return true;
        cur = cur.parent ? byId.get(cur.parent) : undefined;
    }
    return false;
}
