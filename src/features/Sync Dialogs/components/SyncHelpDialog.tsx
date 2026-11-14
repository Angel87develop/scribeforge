/// How to set up a synced folder (OneDrive, Google Drive, Dropbox), step by
/// step. ScribeForge never connects to the cloud itself.

import { useState } from "react";
import { t } from "../../../shared/i18n";
import { IconHelp } from "../../../shared/ui/Icons";
import { useEscape } from "../hooks/useEscape";

type HelpTab = "google_drive" | "onedrive" | "dropbox";

export function SyncHelpDialog({ onClose }: { onClose: () => void }) {
    const [tab, setTab] = useState<HelpTab>("google_drive");
    useEscape(onClose);

    const steps: Record<HelpTab, string[]> = {
        google_drive: [
            t("Install “Google Drive for desktop” from Google's website."),
            t("Open it and sign in with your Google account — in Google's app, not in ScribeForge."),
            t("A new drive appears: “Google Drive (G:)” on Windows, or “Google Drive” in the Finder sidebar on a Mac."),
            t("Save your projects in a folder inside “My Drive”, for example My Drive\\Novels."),
            t("Recommended: right-click that folder → “Available offline”, so projects open quickly and without internet."),
            t("Repeat on your other computer with the same Google account."),
        ],
        onedrive: [
            t("OneDrive comes with Windows. Sign in to it with your Microsoft account (on a Mac, install the OneDrive app)."),
            t("Save your projects in a folder inside OneDrive, for example OneDrive\\Novels."),
            t("Recommended: right-click that folder → “Always keep on this device”."),
            t("Repeat on your other computer with the same Microsoft account."),
        ],
        dropbox: [
            t("Install the Dropbox app and sign in to it."),
            t("Save your projects in a folder inside Dropbox, for example Dropbox\\Novels."),
            t("Recommended: right-click that folder → “Make available offline”."),
            t("Repeat on your other computer with the same Dropbox account."),
        ],
    };

    return (
        <div className="overlay-root" onMouseDown={onClose}>
            <div className="dialog sync-dialog" onMouseDown={(e) => e.stopPropagation()}>
                <div className="dialog-header">
                    <IconHelp size={18} />
                    <span className="dialog-title">{t("Write on several computers")}</span>
                </div>
                <div className="dialog-body">
                    <p>
                        {t("ScribeForge does not connect to your cloud account. It only saves files in the folder you choose; your OneDrive, Google Drive or Dropbox app uploads them and brings them to your other computers.")}
                    </p>
                    <div className="sync-help-tabs">
                        {(["google_drive", "onedrive", "dropbox"] as HelpTab[]).map((id) => (
                            <button key={id} className={tab === id ? "active" : ""} onClick={() => setTab(id)}>
                                {id === "google_drive" ? "Google Drive" : id === "onedrive" ? "OneDrive" : "Dropbox"}
                            </button>
                        ))}
                    </div>
                    <ol className="sync-help-steps">
                        {steps[tab].map((s) => (
                            <li key={s}>{s}</li>
                        ))}
                    </ol>
                    <p className="sync-muted">
                        {t("Close the project when you finish on one computer. If something does not match, ScribeForge warns you and lets you choose, without losing anything.")}
                    </p>
                </div>
                <div className="dialog-footer">
                    <button className="primary" onClick={onClose}>
                        {t("Close")}
                    </button>
                </div>
            </div>
        </div>
    );
}
