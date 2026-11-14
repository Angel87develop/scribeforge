/// Snapshots of a document.
///
/// Mirrors `src-tauri/src/commands/snapshots.rs`.

import { invoke } from "@tauri-apps/api/core";
import type { DocumentDto, RichDoc } from "./documents";

export interface SnapshotMeta {
    id: string;
    document_id: string;
    name: string;
    title: string;
    created_at: string;
    word_count: number;
}

export interface SnapshotDto extends SnapshotMeta {
    content: RichDoc;
}

export interface DiffChunk {
    kind: "equal" | "insert" | "delete";
    text: string;
}

export interface DiffResult {
    chunks: DiffChunk[];
    words_added: number;
    words_removed: number;
}

export const snapshotApi = {
    // Snapshots
    createSnapshot: (documentId: string, name?: string): Promise<SnapshotMeta> =>
        invoke("create_snapshot", { documentId, name }),
    listSnapshots: (documentId: string): Promise<SnapshotMeta[]> =>
        invoke("list_snapshots", { documentId }),
    getSnapshot: (documentId: string, snapshotId: string): Promise<SnapshotDto> =>
        invoke("get_snapshot", { documentId, snapshotId }),
    renameSnapshot: (documentId: string, snapshotId: string, name: string): Promise<void> =>
        invoke("rename_snapshot", { documentId, snapshotId, name }),
    deleteSnapshot: (documentId: string, snapshotId: string): Promise<void> =>
        invoke("delete_snapshot", { documentId, snapshotId }),
    restoreSnapshot: (documentId: string, snapshotId: string): Promise<DocumentDto> =>
        invoke("restore_snapshot", { documentId, snapshotId }),
    /** Compare with the current text, or with another snapshot. */
    diffSnapshot: (documentId: string, snapshotId: string, otherId?: string): Promise<DiffResult> =>
        invoke("diff_snapshot", { documentId, snapshotId, otherId }),
};
