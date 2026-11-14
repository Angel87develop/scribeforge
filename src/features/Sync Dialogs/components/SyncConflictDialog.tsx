/// Combines this computer's version with the one on disk (or a conflict
/// copy), document by document.

import { useCallback, useEffect, useRef, useState } from "react";
import { api, type MergeSide, type SyncConflict } from "../../../shared/ipc";
import { getLanguage, t } from "../../../shared/i18n";
import { IconRefresh } from "../../../shared/ui/Icons";
import { deviceLabel } from "../lib/syncFormat";
import { useEscape } from "../hooks/useEscape";
import { ConflictRow } from "./ConflictRow";

interface Props {
    /** A conflict copy to combine; omitted for the version on disk. */
    copyPath?: string;
    /** `applied` is false when the user cancelled (copies only). */
    onDone: (applied: boolean) => void;
    onError: (msg: string) => void;
}

export function SyncConflictDialog({ copyPath, onDone, onError }: Props) {
    const [data, setData] = useState<SyncConflict | null>(null);
    const [choices, setChoices] = useState<Record<string, MergeSide>>({});
    const [diffFor, setDiffFor] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);
    // Read once per dialog, whatever the parent passes on later renders.
    const callbacks = useRef({ onDone, onError });
    callbacks.current = { onDone, onError };

    useEffect(() => {
        api.getSyncConflict(copyPath)
            .then((d) => {
                setData(d);
                setChoices(Object.fromEntries(d.items.filter((i) => i.change === "both").map((i) => [i.id, i.suggested])));
            })
            .catch((e) => {
                callbacks.current.onError(String(e));
                callbacks.current.onDone(false);
            });
    }, [copyPath]);

    const cancel = useCallback(() => {
        if (!copyPath) return; // The version on disk has to be combined.
        api.cancelSyncConflict().catch(() => undefined);
        onDone(false);
    }, [copyPath, onDone]);
    useEscape(cancel);

    const apply = async () => {
        if (!data) return;
        setBusy(true);
        const label = t("Version from {device} ({date})", {
            device: data.copy_name ?? deviceLabel(data.device_name),
            date: new Date().toLocaleString(getLanguage(), { dateStyle: "short", timeStyle: "short" }),
        });
        try {
            await api.resolveSyncConflict(choices, label);
            onDone(true);
        } catch (e) {
            onError(String(e));
            setBusy(false);
        }
    };

    const other = data ? (data.copy_name ?? deviceLabel(data.device_name)) : "";

    return (
        <div className="overlay-root">
            <div className="dialog sync-dialog sync-conflict" onMouseDown={(e) => e.stopPropagation()}>
                <div className="dialog-header">
                    <IconRefresh size={18} />
                    <span className="dialog-title">{copyPath ? t("Combine with another copy") : t("Changes on two computers")}</span>
                </div>
                <div className="dialog-body">
                    {!data ? (
                        <p>{t("Comparing…")}</p>
                    ) : (
                        <>
                            <p>
                                {copyPath
                                    ? t("“{file}” has changes that are not in the open project.", { file: data.copy_name ?? "" })
                                    : t("This project was changed here and on {device}.", { device: other })}
                            </p>
                            {data.items.length === 0 ? (
                                <p className="sync-muted">{t("Both versions have the same documents.")}</p>
                            ) : (
                                <div className="sync-items">
                                    {data.items.map((item) => (
                                        <ConflictRow
                                            key={item.id}
                                            item={item}
                                            other={other}
                                            choice={choices[item.id]}
                                            onChoose={(side) => setChoices((c) => ({ ...c, [item.id]: side }))}
                                            showDiff={diffFor === item.id}
                                            onToggleDiff={() => setDiffFor((d) => (d === item.id ? null : item.id))}
                                            onError={onError}
                                        />
                                    ))}
                                </div>
                            )}
                            <p className="sync-muted">
                                {t("“Keep both” keeps this computer's text and saves the other one as a snapshot of the document, so nothing is lost.")}
                            </p>
                        </>
                    )}
                </div>
                <div className="dialog-footer">
                    {copyPath && <button onClick={cancel}>{t("Cancel")}</button>}
                    <button className="primary" disabled={!data || busy} onClick={apply}>
                        {copyPath ? t("Combine") : t("Apply")}
                    </button>
                </div>
            </div>
        </div>
    );
}
