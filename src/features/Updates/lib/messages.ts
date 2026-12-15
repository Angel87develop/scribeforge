/// What can go wrong with a new version, as the program says it (see
/// `src-tauri/src/updates/`) and as the user reads it.

import { t } from "../../../shared/i18n";
import { isExternalChange, type UpdateStatus } from "../../../shared/ipc";

/** Said when the user stops the download: there is nothing to tell. */
export const STOPPED = "the download was stopped";

const MESSAGES: Record<string, { says: string }> = {
    "the site of ScribeForge cannot be reached": { says: "The ScribeForge site cannot be reached. Check the internet connection and try again." },
    "no version has been announced yet": { says: "No newer version has been announced yet." },
    "the announcement of the new version cannot be read": { says: "The site answered something that cannot be read. Try again later." },
    "the announcement of the new version is not signed by ScribeForge": { says: "The announcement of the new version is not signed by ScribeForge, so it was ignored." },
    "the address of the new version is not safe": { says: "The announcement of the new version is not signed by ScribeForge, so it was ignored." },
    "the download was cut; try again later": { says: "The download was cut. Try again later." },
    "the new version arrived damaged and was thrown away": { says: "The new version arrived damaged and was thrown away. Try again later." },
    "the new version is not there any more; look for it again": { says: "The new version is not on this computer any more. Look for it again." },
    "the new version has no installer for this copy": { says: "The new version has no installer for this copy of ScribeForge. Download it from the site." },
    "ScribeForge is open in another window; close it first": { says: "ScribeForge is open in another window. Close it first, so that nothing is lost there." },
};

/** Why a copy does not look for new versions by itself. */
export function whyNot(status: UpdateStatus): string {
    return status.from_store
        ? t("This copy of ScribeForge came from the Microsoft Store, which keeps it up to date.")
        : t("This copy of ScribeForge does not look for new versions. They are on its site.");
}

export function messageOf(error: unknown): string {
    if (isExternalChange(error)) return t("The project was changed on another computer. Save it first and choose which version to keep.");
    const text = String(error);
    return MESSAGES[text] ? t(MESSAGES[text].says) : text;
}
