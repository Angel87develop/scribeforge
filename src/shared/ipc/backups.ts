/// Backups kept on this computer.
///
/// Mirrors `src-tauri/src/commands/backups.rs`.

import { invoke } from "@tauri-apps/api/core";

export interface BackupDto {
    path: string;
    file_name: string;
    created_at: string | null;
    size: number;
}

export const backupApi = {
    listLocalBackups: (): Promise<BackupDto[]> => invoke("list_local_backups"),
    restoreLocalBackup: (path: string): Promise<void> => invoke("restore_local_backup", { path }),
};
