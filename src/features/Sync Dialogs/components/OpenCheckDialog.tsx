/// Asked before opening a project that another computer has open, or whose
/// latest version is still syncing. "Wait" looks again until it arrives.

import { useEffect, useState } from "react";
import { api, type OpenCheck } from "../../../shared/ipc";
import { t } from "../../../shared/i18n";
import { IconClock } from "../../../shared/ui/Icons";
import { ago, deviceLabel } from "../lib/syncFormat";
import { useEscape } from "../hooks/useEscape";

export function OpenCheckDialog({
    path,
    check: initial,
    onOpen,
    onCancel,
}: {
    path: string;
    check: OpenCheck;
    onOpen: (readOnly: boolean) => void;
    onCancel: () => void;
}) {
    const [check, setCheck] = useState(initial);
    const [waiting, setWaiting] = useState(false);
    useEscape(onCancel);

    // "Wait": look again every few seconds and open as soon as the version
    // from the other computer is here.
    useEffect(() => {
        if (!waiting) return;
        const id = window.setInterval(async () => {
            try {
                const next = await api.checkProjectOpen(path);
                if (next.status === "ok") {
                    window.clearInterval(id);
                    onOpen(false);
                } else {
                    setCheck(next);
                    if (next.status !== "syncing") setWaiting(false);
                }
            } catch {
                // The file may be mid-download; try again on the next tick.
            }
        }, 3000);
        return () => window.clearInterval(id);
    }, [waiting, path, onOpen]);

    return (
        <div className="overlay-root" onMouseDown={onCancel}>
            <div className="dialog sync-dialog" onMouseDown={(e) => e.stopPropagation()}>
                {check.status === "open_elsewhere" && (
                    <>
                        <div className="dialog-header">
                            <span className="sync-dialog-icon">🔒</span>
                            <span className="dialog-title">
                                {t("This project is open on {device}", { device: deviceLabel(check.device_name) })}
                            </span>
                        </div>
                        <div className="dialog-body">
                            <p>{t("Last activity: {when}.", { when: ago(check.last_seen) })}</p>
                            <p className="sync-muted">
                                {t("If you write in both places at once, you may have to choose between versions later.")}
                            </p>
                        </div>
                        <div className="dialog-footer">
                            <button onClick={onCancel}>{t("Cancel")}</button>
                            <button onClick={() => onOpen(false)}>{t("Open anyway")}</button>
                            <button className="primary" autoFocus onClick={() => onOpen(true)}>
                                {t("Open read-only")}
                            </button>
                        </div>
                    </>
                )}
                {check.status === "syncing" && (
                    <>
                        <div className="dialog-header">
                            <span className="sync-dialog-icon">⏳</span>
                            <span className="dialog-title">{t("The latest version is still syncing")}</span>
                        </div>
                        <div className="dialog-body">
                            <p>
                                {t("You saved this project on {device} {when}, but your cloud app has not brought that version to this computer yet.", {
                                    device: deviceLabel(check.device_name),
                                    when: ago(check.saved_at),
                                })}
                            </p>
                            {waiting && (
                                <p className="sync-waiting">
                                    <span className="spinner" /> {t("Waiting for the new version…")}
                                </p>
                            )}
                        </div>
                        <div className="dialog-footer">
                            <button onClick={onCancel}>{t("Cancel")}</button>
                            <button onClick={() => onOpen(false)}>{t("Open the version that is here")}</button>
                            <button className="primary" autoFocus disabled={waiting} onClick={() => setWaiting(true)}>
                                <IconClock size={14} /> {t("Wait")}
                            </button>
                        </div>
                    </>
                )}
            </div>
        </div>
    );
}
