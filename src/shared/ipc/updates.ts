/// New versions of ScribeForge.
///
/// Mirrors `src-tauri/src/commands/updates.rs`.

import { Channel, invoke } from "@tauri-apps/api/core";

export interface NewVersion {
    version: string;
    /** The day it came out, as `2026-12-14`; empty when unknown. */
    date: string;
    /** What it brings, in the language of the interface. */
    notes: string[];
    /** Of its installer, in bytes. */
    size: number;
}

export interface UpdateStatus {
    /** The version that is running. */
    version: string;
    /** False in a copy that cannot check who announces a new version. */
    enabled: boolean;
    /** The Microsoft Store installed this copy, and updates it. */
    from_store: boolean;
    automatic: boolean;
    last_check: string | null;
    found: NewVersion | null;
    /** Fetched and checked: it only has to be installed. */
    ready: boolean;
    fetching: boolean;
    /** It will be installed when ScribeForge closes. */
    on_exit: boolean;
    /** The last installation, until the user has seen how it went. */
    tried: { release: NewVersion; done: boolean } | null;
}

export const updateApi = {
    getUpdateStatus: (): Promise<UpdateStatus> => invoke("get_update_status"),
    /** Not `byHand`: only when it is allowed and it is time to. */
    checkForUpdates: (byHand: boolean): Promise<UpdateStatus> => invoke("check_for_updates", { byHand }),
    /** `onBytes` hears how many bytes have come. */
    fetchUpdate: (onBytes: (done: number) => void): Promise<UpdateStatus> => {
        const progress = new Channel<number>();
        progress.onmessage = onBytes;
        return invoke("fetch_update", { progress });
    },
    stopUpdate: (): Promise<void> => invoke("stop_update"),
    /** Saves the project, closes ScribeForge and opens it again. */
    installUpdate: (): Promise<void> => invoke("install_update"),
    updateOnExit: (on: boolean): Promise<UpdateStatus> => invoke("update_on_exit", { on }),
    skipUpdate: (): Promise<UpdateStatus> => invoke("skip_update"),
    forgetUpdate: (): Promise<UpdateStatus> => invoke("forget_update"),
};
