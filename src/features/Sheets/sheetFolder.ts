/// Where a sheet added from a list is kept in the binder.

import { api, type DocumentMetaDto } from "../../shared/ipc";
import { t } from "../../shared/i18n";
import type { SheetKindInfo } from "./lib/kinds";

/** Names that the templates give to the folder of a kind, besides its own. */
const ALSO: Record<string, string[] | undefined> = { character: ["characters"], place: ["places", "locations", "settings"] };

/** Beside the last one added; otherwise in Research, in the item of the
 *  template for them or in a new folder. */
export async function sheetFolder(binder: DocumentMetaDto[], kind: SheetKindInfo): Promise<string> {
    const last = binder
        .filter((d) => d.sheet_kind === kind.id && !d.in_trash && d.parent)
        .sort((a, b) => a.created_at.localeCompare(b.created_at))
        .pop();
    if (last?.parent) return last.parent;

    const research = binder.find((d) => d.kind === "research_root");
    if (!research) throw new Error(t("No suitable parent folder. Select a folder first."));
    const titles = [kind.plural.toLowerCase(), ...(ALSO[kind.id] ?? [])];
    const existing = binder.find((d) => d.parent === research.id && titles.includes(d.title.trim().toLowerCase()));
    if (existing) return existing.id;
    return (await api.createDocument(research.id, "folder", kind.plural)).id;
}
