/// The "Updates" section of the preferences.

import type { Preferences } from "../../../shared/ipc";
import { t } from "../../../shared/i18n";
import { momentOf } from "../lib/format";
import { whyNot } from "../lib/messages";
import { useUpdates } from "../updates";

interface Props {
    updates: Preferences["updates"];
    onChange: (updates: Partial<Preferences["updates"]>) => void;
}

export function UpdatePreferences({ updates, onChange }: Props) {
    const { status, looking, look } = useUpdates();
    if (!status) return null;
    const last = status.last_check && momentOf(status.last_check);
    return (
        <>
            <p className="prefs-note">{t("This is ScribeForge {v}.", { v: status.version })}</p>
            {status.enabled ? (
                <>
                    <label className="prefs-check">
                        <input type="checkbox" checked={updates.automatic} onChange={(e) => onChange({ automatic: e.target.checked })} />
                        {t("Look for new versions once a day and download them")}
                    </label>
                    <p className="prefs-note">
                        {t("It only asks the ScribeForge site which is the last version. It says nothing about you, your computer or your projects, and nothing is installed until you say so.")}
                    </p>
                    <p>
                        <button type="button" onClick={look} disabled={looking}>
                            {t("Look now")}
                        </button>
                    </p>
                    {last && <p className="prefs-note upd-last">{t("Last looked: {when}", { when: last })}</p>}
                </>
            ) : (
                <p className="prefs-note">{whyNot(status)}</p>
            )}
        </>
    );
}
