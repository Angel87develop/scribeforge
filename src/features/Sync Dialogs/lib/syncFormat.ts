/// Names and dates as the sync dialogs show them.

import type { CloudProvider } from "../../../shared/ipc";
import { getLanguage, t } from "../../../shared/i18n";

/** The other computer's name, or a generic one when it has none. */
export function deviceLabel(name: string | null | undefined): string {
    return name ? name : t("another computer");
}

export function providerFolderLabel(p: CloudProvider): string {
    switch (p) {
        case "onedrive":
            return t("OneDrive folder");
        case "google_drive":
            return t("Google Drive folder");
        case "dropbox":
            return t("Dropbox folder");
        case "icloud":
            return t("iCloud Drive folder");
    }
}

/** "2 minutes ago", in the interface language. */
export function ago(iso: string | null): string {
    if (!iso) return "—";
    const secs = Math.round((new Date(iso).getTime() - Date.now()) / 1000);
    const rtf = new Intl.RelativeTimeFormat(getLanguage(), { numeric: "auto" });
    if (Math.abs(secs) < 60) return rtf.format(secs, "second");
    if (Math.abs(secs) < 3600) return rtf.format(Math.round(secs / 60), "minute");
    if (Math.abs(secs) < 86400) return rtf.format(Math.round(secs / 3600), "hour");
    return rtf.format(Math.round(secs / 86400), "day");
}

export function dateTime(iso: string | null): string {
    if (!iso) return "—";
    return new Date(iso).toLocaleString(getLanguage(), { dateStyle: "medium", timeStyle: "short" });
}
