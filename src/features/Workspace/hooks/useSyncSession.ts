/// Working from several computers (a synced folder). A poll tells other
/// computers this one has the project open and notices versions saved
/// elsewhere. Those are reloaded, or combined with local changes in the
/// conflict dialog. Also: read-only mode while another computer has the
/// project open, and closing the project safely.

import { useCallback, useEffect, useRef, useState, type Dispatch, type SetStateAction } from "react";
import {
    api,
    isExternalChange,
    type ConflictCopy,
    type CurrentProjectDto,
    type Preferences,
    type SyncStatus,
} from "../../../shared/ipc";
import { t } from "../../../shared/i18n";
import { deviceLabel } from "../../Sync Dialogs";
import { SYNC_POLL_MS } from "../model";

interface Deps {
    prefs: Preferences | null;
    flushEditors: () => Promise<void>;
    refresh: () => Promise<void>;
    textReplaced: () => void;
    setProject: Dispatch<SetStateAction<CurrentProjectDto | null>>;
    setStatus: (message: string) => void;
    setError: (message: string | null) => void;
}

/** The conflict dialog: the version on disk, or a conflict copy. `then`
 *  continues what the conflict interrupted (closing, quitting). */
export interface ConflictState {
    copy?: ConflictCopy;
    then?: () => void;
}

export function useSyncSession({ prefs, flushEditors, refresh, textReplaced, setProject, setStatus, setError }: Deps) {
    const [syncStatus, setSyncStatus] = useState<SyncStatus | null>(null);
    /** Name of another computer that has the project open ("" unnamed). */
    const [openElsewhere, setOpenElsewhere] = useState<string | null>(null);
    /** A newer version waits to be reloaded (automatic reload is off). */
    const [newVersionFrom, setNewVersionFrom] = useState<string | null>(null);
    const [conflict, setConflict] = useState<ConflictState | null>(null);
    const [conflictCopies, setConflictCopies] = useState<ConflictCopy[]>([]);
    /** True while a version from another computer is being handled. */
    const syncBusy = useRef(false);
    const readOnly = syncStatus?.read_only ?? false;

    const refreshSyncStatus = useCallback(() => {
        api.getSyncStatus()
            .then(setSyncStatus)
            .catch(() => undefined);
    }, []);

    /** Copies a cloud client made of this project, offered for combining. */
    const loadConflictCopies = useCallback(() => {
        api.listConflictCopies()
            .then(setConflictCopies)
            .catch(() => undefined);
    }, []);

    /** Take the version on disk (nothing unsaved here). */
    const reloadFromOtherComputer = useCallback(
        async (device: string) => {
            const { changed } = await api.reloadFromDisk();
            setNewVersionFrom(null);
            await refresh();
            textReplaced();
            const shown = changed.slice(0, 3).join(", ") + (changed.length > 3 ? "…" : "");
            setStatus(
                changed.length
                    ? t("Updated with changes from {device} ({titles})", { device: deviceLabel(device), titles: shown })
                    : t("Updated from {device}", { device: deviceLabel(device) }),
            );
        },
        [refresh, textReplaced, setStatus],
    );

    /** Another computer saved the project: reload it when nothing here is
     *  unsaved, otherwise combine both in the conflict dialog. `then` runs
     *  once the versions agree again. */
    const handleExternalChange = useCallback(
        async (then?: () => void) => {
            if (syncBusy.current) return;
            syncBusy.current = true;
            try {
                await flushEditors();
                const [dirty, poll] = await Promise.all([api.isProjectDirty(), api.syncPoll()]);
                if (dirty) {
                    // Stays busy until the conflict dialog closes.
                    setConflict({ then });
                    return;
                }
                if (then || readOnly || (prefs?.sync.auto_reload ?? true)) {
                    await reloadFromOtherComputer(poll.saved_by);
                    then?.();
                } else {
                    setNewVersionFrom(poll.saved_by);
                }
                syncBusy.current = false;
            } catch (e) {
                syncBusy.current = false;
                setError(String(e));
            }
        },
        [flushEditors, readOnly, prefs, reloadFromOtherComputer, setError],
    );

    // Tell other computers this one still has the project open, and notice
    // versions they saved.
    useEffect(() => {
        const id = window.setInterval(async () => {
            if (syncBusy.current) return;
            try {
                const poll = await api.syncPoll();
                setOpenElsewhere(poll.open_elsewhere);
                if (poll.external_change) await handleExternalChange();
            } catch {
                // A folder that is briefly unavailable; try again next time.
            }
        }, SYNC_POLL_MS);
        return () => window.clearInterval(id);
    }, [handleExternalChange]);

    /** Called by the conflict dialog when it closes. `applied` is true when
     *  the versions were combined. */
    const conflictDone = useCallback(
        async (applied: boolean) => {
            const done = conflict;
            setConflict(null);
            syncBusy.current = false;
            if (!applied || !done) return;
            await refresh();
            textReplaced();
            setProject((p) => (p ? { ...p, dirty: false } : p));
            setStatus(t("Combined the changes from both versions."));
            if (done.copy) {
                const copy = done.copy;
                setConflictCopies((list) => list.filter((c) => c.path !== copy.path));
                if (confirm(t("Move the copy “{name}” to the recycle bin?", { name: copy.file_name }))) {
                    api.trashConflictCopy(copy.path).catch((e) => setError(String(e)));
                }
            }
            done.then?.();
        },
        [conflict, refresh, textReplaced, setProject, setStatus, setError],
    );

    /** Save and close the project here, then `after`. If another computer
     *  saved it meanwhile, combine both versions first. */
    const closeThen = useCallback(
        async (after: () => void | Promise<void>) => {
            await flushEditors();
            try {
                await api.closeProject();
            } catch (e) {
                if (isExternalChange(e)) {
                    syncBusy.current = true;
                    setConflict({ then: () => closeThen(after) });
                } else {
                    setError(String(e));
                }
                return;
            }
            await after();
        },
        [flushEditors, setError],
    );

    const takeOver = useCallback(async () => {
        try {
            await api.syncTakeOver();
            refreshSyncStatus();
            setStatus(t("You can edit the project on this computer."));
        } catch (e) {
            setError(String(e));
        }
    }, [refreshSyncStatus, setStatus, setError]);

    /** The user chose to review one of the conflict copies. */
    const reviewConflictCopy = useCallback(
        async (copy: ConflictCopy) => {
            await flushEditors();
            syncBusy.current = true;
            setConflict({ copy });
        },
        [flushEditors],
    );

    const ignoreConflictCopies = useCallback(() => setConflictCopies([]), []);

    return {
        syncStatus,
        readOnly,
        openElsewhere,
        newVersionFrom,
        conflict,
        conflictCopies,
        syncBusy,
        refreshSyncStatus,
        loadConflictCopies,
        reloadFromOtherComputer,
        handleExternalChange,
        conflictDone,
        closeThen,
        takeOver,
        reviewConflictCopy,
        ignoreConflictCopies,
    };
}
