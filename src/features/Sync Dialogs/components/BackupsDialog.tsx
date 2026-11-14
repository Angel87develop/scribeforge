/// This computer's backups of the open project, with a restore button for each.

import { useEffect, useState } from "react";
import { api, type BackupDto } from "../../../shared/ipc";
import { getLanguage, t } from "../../../shared/i18n";
import { IconClock } from "../../../shared/ui/Icons";
import { dateTime } from "../lib/syncFormat";
import { useEscape } from "../hooks/useEscape";

export function BackupsDialog({
    onClose,
    onRestored,
    onError,
}: {
    onClose: () => void;
    /** Called after a backup replaced the project (already saved). */
    onRestored: () => void;
    onError: (msg: string) => void;
}) {
    const [backups, setBackups] = useState<BackupDto[] | null>(null);
    useEscape(onClose);

    useEffect(() => {
        api.listLocalBackups()
            .then(setBackups)
            .catch((e) => onError(String(e)));
    }, [onError]);

    const restore = async (b: BackupDto) => {
        if (!confirm(t("Replace the project with the backup from {date}?", { date: dateTime(b.created_at) }))) return;
        try {
            await api.restoreLocalBackup(b.path);
            onRestored();
        } catch (e) {
            onError(String(e));
        }
    };

    return (
        <div className="overlay-root" onMouseDown={onClose}>
            <div className="dialog sync-dialog" onMouseDown={(e) => e.stopPropagation()}>
                <div className="dialog-header">
                    <IconClock size={18} />
                    <span className="dialog-title">{t("Backups")}</span>
                </div>
                <div className="dialog-body">
                    {!backups ? (
                        <p>{t("Loading…")}</p>
                    ) : backups.length === 0 ? (
                        <p className="sync-muted">{t("There are no backups of this project on this computer yet.")}</p>
                    ) : (
                        <div className="sync-items">
                            {backups.map((b) => (
                                <div key={b.path} className="sync-item-row">
                                    <span className="sync-item-title">{dateTime(b.created_at)}</span>
                                    <span className="sync-item-where">
                                        {(b.size / 1024).toLocaleString(getLanguage(), { maximumFractionDigits: 0 })} KB
                                    </span>
                                    <button onClick={() => restore(b)}>{t("Restore")}</button>
                                </div>
                            ))}
                        </div>
                    )}
                    <p className="sync-muted">
                        {t("These backups are kept only on this computer. For versions saved on another computer, use your cloud's version history (right-click the file → Version history).")}
                    </p>
                </div>
                <div className="dialog-footer">
                    <button onClick={onClose}>{t("Close")}</button>
                </div>
            </div>
        </div>
    );
}
