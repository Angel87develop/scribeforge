/// Working from several computers.
///
/// Mirrors `src-tauri/src/commands/sync.rs`.

import { invoke } from "@tauri-apps/api/core";
import type { DiffResult } from "./snapshots";

// ---------------------------------------------------------------------------
// Working from several computers (mirrors `sync` and its commands in Rust)
// ---------------------------------------------------------------------------

/** Exact text of `AppError::ExternalChange`: another computer saved the
 *  project since this one last read or wrote it. */
export const EXTERNAL_CHANGE = "the project file was changed on another computer";

export function isExternalChange(e: unknown): boolean {
    return String(e) === EXTERNAL_CHANGE;
}

export interface ConflictCopy {
    path: string;
    file_name: string;
    modified_at: string | null;
}

/** Device names are "" when the other computer has no name. */
export type OpenCheck =
    | { status: "ok" }
    | { status: "open_elsewhere"; device_name: string; last_seen: string }
    | { status: "syncing"; device_name: string; saved_at: string };

export type CloudProvider = "onedrive" | "google_drive" | "dropbox" | "icloud";

export interface SyncStatus {
    provider: CloudProvider | null;
    read_only: boolean;
}

export interface SyncPoll {
    external_change: boolean;
    dirty: boolean;
    open_elsewhere: string | null;
    saved_by: string;
}

export type MergeSide = "local" | "remote" | "both";

export interface MergeItem {
    id: string;
    title: string;
    change: "local_only" | "remote_only" | "both";
    suggested: MergeSide;
    local_deleted: boolean;
    remote_deleted: boolean;
    comparable: boolean;
}

export interface SyncConflict {
    device_name: string;
    /** File name of the conflict copy being combined, or null. */
    copy_name: string | null;
    items: MergeItem[];
}

export const syncApi = {
    // Working from several computers
    checkProjectOpen: (path: string): Promise<OpenCheck> => invoke("check_project_open", { path }),
    listConflictCopies: (): Promise<ConflictCopy[]> => invoke("list_conflict_copies"),
    getSyncStatus: (): Promise<SyncStatus> => invoke("get_sync_status"),
    syncPoll: (): Promise<SyncPoll> => invoke("sync_poll"),
    reloadFromDisk: (): Promise<{ changed: string[] }> => invoke("reload_from_disk"),
    getSyncConflict: (copyPath?: string): Promise<SyncConflict> => invoke("get_sync_conflict", { copyPath }),
    syncConflictDiff: (id: string): Promise<DiffResult> => invoke("sync_conflict_diff", { id }),
    resolveSyncConflict: (choices: Record<string, MergeSide>, snapshotLabel: string): Promise<void> =>
        invoke("resolve_sync_conflict", { choices, snapshotLabel }),
    cancelSyncConflict: (): Promise<void> => invoke("cancel_sync_conflict"),
    trashConflictCopy: (path: string): Promise<void> => invoke("trash_conflict_copy", { path }),
    syncTakeOver: (): Promise<void> => invoke("sync_take_over"),
};
