/// First-run card: keep projects in a cloud folder to use several computers.
/// Dismissing it is remembered.

import { useState } from "react";
import { t } from "../../../shared/i18n";
import { SyncHelpDialog } from "./SyncHelpDialog";

const TIP_KEY = "sf.syncTip.dismissed";

function tipDismissed(): boolean {
    try {
        return localStorage.getItem(TIP_KEY) === "1";
    } catch {
        return false;
    }
}

export function SyncTip({ onChooseFolder }: { onChooseFolder: () => void }) {
    const [hidden, setHidden] = useState(tipDismissed);
    const [help, setHelp] = useState(false);
    if (hidden) return null;
    const dismiss = () => {
        try {
            localStorage.setItem(TIP_KEY, "1");
        } catch {
            // Without storage the card simply shows again next time.
        }
        setHidden(true);
    };
    return (
        <div className="sync-tip">
            <div className="sync-tip-title">💡 {t("Do you write on several computers?")}</div>
            <div className="sync-tip-text">
                {t("Save your projects inside your OneDrive, Google Drive or Dropbox folder and open them on any computer with ScribeForge.")}
            </div>
            <div className="sync-tip-actions">
                <button
                    className="primary"
                    onClick={() => {
                        onChooseFolder();
                        dismiss();
                    }}
                >
                    {t("Choose projects folder")}
                </button>
                <button onClick={() => setHelp(true)}>{t("How do I set it up?")}</button>
                <button className="subtle" onClick={dismiss}>
                    {t("Not now")}
                </button>
            </div>
            {help && <SyncHelpDialog onClose={() => setHelp(false)} />}
        </div>
    );
}
