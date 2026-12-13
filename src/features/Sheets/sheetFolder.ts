/// Where a character or a place added from a list is kept in the binder.

import { api, type DocumentMetaDto } from "../../shared/ipc";
import { t } from "../../shared/i18n";
import type { SheetKind } from "./sheetTemplates";

/** The name of their folder in Research, and others that the templates give it. */
const FOLDERS: Record<SheetKind, { title: string; also: string[] }> = {
    character: { title: "Characters", also: [] },
    place: { title: "Places", also: ["locations", "settings"] },
};

/** Beside the last one added; otherwise in Research, in the item of the
 *  template for them or in a new folder. */
export async function sheetFolder(binder: DocumentMetaDto[], kind: SheetKind): Promise<string> {
    const last = binder
        .filter((d) => d.sheet_kind === kind && !d.in_trash && d.parent)
        .sort((a, b) => a.created_at.localeCompare(b.created_at))
        .pop();
    if (last?.parent) return last.parent;

    const research = binder.find((d) => d.kind === "research_root");
    if (!research) throw new Error(t("No suitable parent folder. Select a folder first."));
    const { title, also } = FOLDERS[kind];
    const titles = [title.toLowerCase(), t(title).toLowerCase(), ...also];
    const existing = binder.find((d) => d.parent === research.id && titles.includes(d.title.trim().toLowerCase()));
    if (existing) return existing.id;
    return (await api.createDocument(research.id, "folder", t(title))).id;
}
