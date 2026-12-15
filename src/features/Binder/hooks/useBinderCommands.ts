/// The commands the binder runs on documents: create, rename, duplicate,
/// icon, trash, restore, purge and sheets. Each one refreshes the workspace
/// afterwards.

import { useCallback, type Dispatch, type SetStateAction } from "react";
import { api, type DocumentMetaDto } from "../../../shared/ipc";
import { t } from "../../../shared/i18n";
import type { SheetKindInfo } from "../../Sheets/lib/kinds";
import { addSheet, createSheet } from "../../Sheets/sheetTemplates";
import { defaultParentId } from "../binderTree";

interface Deps {
    binder: DocumentMetaDto[];
    selectedId: string | null;
    expanded: Set<string>;
    onToggle: (id: string) => void;
    onRefresh: () => void;
    onSelect: (id: string, kind: string) => void;
    onError: (msg: string) => void;
    closeMenu: () => void;
    setRenamingId: Dispatch<SetStateAction<string | null>>;
}

export function useBinderCommands({
    binder,
    selectedId,
    expanded,
    onToggle,
    onRefresh,
    onSelect,
    onError,
    closeMenu,
    setRenamingId,
}: Deps) {
    const handleNewSheet = useCallback(
        async (parent: string, kind: SheetKindInfo) => {
            closeMenu();
            try {
                const id = await createSheet(binder, parent, kind);
                if (!expanded.has(parent)) onToggle(parent);
                onRefresh();
                onSelect(id, "document");
            } catch (e) {
                onError(String(e));
            }
        },
        [binder, expanded, onToggle, onRefresh, onSelect, onError, closeMenu],
    );

    const handleAddSheet = useCallback(
        async (target: DocumentMetaDto, kind: SheetKindInfo) => {
            closeMenu();
            try {
                await addSheet(target, kind);
                onRefresh();
                onSelect(target.id, target.kind);
            } catch (e) {
                onError(String(e));
            }
        },
        [onRefresh, onSelect, onError, closeMenu],
    );

    /** Header buttons: create under the current selection (or Draft). */
    const handleCreate = useCallback(
        async (kind: "document" | "folder" | "research") => {
            const parent = defaultParentId(binder, selectedId);
            if (!parent) {
                onError(t("No suitable parent folder. Select a folder first."));
                return;
            }
            try {
                await api.createDocument(parent, kind);
                onRefresh();
            } catch (e) {
                onError(String(e));
            }
        },
        [binder, selectedId, onRefresh, onError],
    );

    /** Context menu: create under an explicit parent, then make sure the
     *  parent is expanded so the new item is visible. */
    const handleCreateUnder = useCallback(
        async (parent: string, kind: "document" | "folder") => {
            closeMenu();
            try {
                await api.createDocument(parent, kind);
                if (!expanded.has(parent)) onToggle(parent);
                onRefresh();
            } catch (e) {
                onError(String(e));
            }
        },
        [expanded, onToggle, onRefresh, onError, closeMenu],
    );

    const handleSetIcon = useCallback(
        async (id: string, icon: string) => {
            closeMenu();
            try {
                await api.updateDocument({ id, icon });
                onRefresh();
            } catch (e) {
                onError(String(e));
            }
        },
        [onRefresh, onError, closeMenu],
    );

    const handleRename = useCallback(
        async (id: string, title: string) => {
            try {
                await api.renameDocument(id, title);
                setRenamingId(null);
                onRefresh();
            } catch (e) {
                onError(String(e));
            }
        },
        [setRenamingId, onRefresh, onError],
    );

    const handleDuplicate = useCallback(
        async (id: string) => {
            try {
                await api.duplicateDocument(id);
                onRefresh();
            } catch (e) {
                onError(String(e));
            }
        },
        [onRefresh, onError],
    );

    const handleTrash = useCallback(
        async (id: string) => {
            try {
                await api.moveToTrash(id);
                onRefresh();
            } catch (e) {
                onError(String(e));
            }
        },
        [onRefresh, onError],
    );

    const handleRestore = useCallback(
        async (id: string) => {
            try {
                await api.restoreFromTrash(id);
                onRefresh();
            } catch (e) {
                onError(String(e));
            }
        },
        [onRefresh, onError],
    );

    const handlePurge = useCallback(
        async (id: string) => {
            if (!confirm(t("Delete permanently? This cannot be undone."))) return;
            try {
                await api.purgeDocument(id);
                onRefresh();
            } catch (e) {
                onError(String(e));
            }
        },
        [onRefresh, onError],
    );

    const handleEmptyTrash = useCallback(async () => {
        if (!confirm(t("Empty the Trash? All items will be permanently deleted."))) return;
        try {
            await api.emptyTrash();
            onRefresh();
        } catch (e) {
            onError(String(e));
        }
    }, [onRefresh, onError]);

    return {
        handleNewSheet,
        handleAddSheet,
        handleCreate,
        handleCreateUnder,
        handleSetIcon,
        handleRename,
        handleDuplicate,
        handleTrash,
        handleRestore,
        handlePurge,
        handleEmptyTrash,
    };
}
