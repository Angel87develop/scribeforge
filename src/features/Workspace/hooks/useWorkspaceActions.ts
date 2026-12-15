/// Every command the menus, the toolbar and the keyboard can trigger. One
/// `action(name)` dispatches them, so the surfaces stay thin.

import { useCallback, type Dispatch, type MutableRefObject, type SetStateAction } from "react";
import { api, type AnyMap, type CurrentProjectDto, type DocumentMetaDto, type Preferences } from "../../../shared/ipc";
import { getLanguage, t, tn } from "../../../shared/i18n";
import type { EditorApi } from "../../Editor/editorApi";
import { currentKind } from "../../Sheets/lib/kinds";
import { createSheet } from "../../Sheets/sheetTemplates";
import { useUpdates } from "../../Updates/updates";
import type { MenuAction } from "../MenuBar";
import { BINDER_DEFAULT_WIDTH, BOOK_DEFAULT_WIDTH, INSPECTOR_DEFAULT_WIDTH, BINDER_OPEN_KEY, INSPECTOR_OPEN_KEY, BINDER_KEY, BOOK_KEY, INSPECTOR_KEY, defaultParentId, isFolderKind } from "../model";
import type { WorkspaceDialogs } from "./useWorkspaceDialogs";
import type { usePanelLayout } from "./usePanelLayout";

interface Deps {
    onBackToTemplates: (intent?: "import") => void;
    project: CurrentProjectDto | null;
    binder: DocumentMetaDto[];
    selectedId: string | null;
    readOnly: boolean;
    compositionOpen: boolean;
    prefs: Preferences | null;
    savePrefs: (prefs: Preferences) => Promise<Preferences>;
    editorApisRef: MutableRefObject<Map<string, EditorApi>>;
    focusedPaneRef: MutableRefObject<string>;
    flushEditors: () => Promise<void>;
    save: () => Promise<boolean>;
    closeThen: (after: () => void | Promise<void>) => Promise<void>;
    refresh: () => Promise<void>;
    selectDoc: (id: string, kind: string) => void;
    setExpanded: Dispatch<SetStateAction<Set<string>>>;
    setSelectedId: Dispatch<SetStateAction<string | null>>;
    setSelectedKind: Dispatch<SetStateAction<string | null>>;
    setReloadToken: Dispatch<SetStateAction<number>>;
    setError: (message: string | null) => void;
    setStatus: (message: string) => void;
    panels: ReturnType<typeof usePanelLayout>;
    dialogs: WorkspaceDialogs;
    setSearchOpen: (open: boolean) => void;
}

/** Clipboard and history commands, mapped to the browser's editing commands. */
const EDIT_COMMANDS: Partial<Record<MenuAction, string>> = {
    "undo": "undo",
    "redo": "redo",
    "cut": "cut",
    "copy": "copy",
    "paste": "paste",
    "select-all": "selectAll",
};

/** The command that opens each map. */
const MAPS = { "relationship-map": "characters", "family-tree": "family", "place-map": "places", "world-map": "world", "sheets": "library" } satisfies Partial<Record<MenuAction, AnyMap>>;

export function useWorkspaceActions(deps: Deps) {
    const {
        onBackToTemplates,
        project,
        binder,
        selectedId,
        readOnly,
        compositionOpen,
        prefs,
        savePrefs,
        editorApisRef,
        focusedPaneRef,
        flushEditors,
        save,
        closeThen,
        refresh,
        selectDoc,
        setExpanded,
        setSelectedId,
        setSelectedKind,
        setReloadToken,
        setError,
        setStatus,
        panels,
        dialogs,
        setSearchOpen,
    } = deps;
    const updates = useUpdates();

    async function createChild(kind: "document" | "folder") {
        const parent = defaultParentId(binder, selectedId);
        if (!parent) {
            setError(t("No suitable parent folder. Select a folder first."));
            return;
        }
        try {
            const meta = await api.createDocument(parent, kind);
            setExpanded((prev) => new Set(prev).add(parent));
            await refresh();
            setSelectedId(meta.id);
            if (kind === "document") setSelectedKind("document");
        } catch (e) {
            setError(String(e));
        }
    }

    const action = useCallback(
        async (a: MenuAction) => {
            setError(null);
            try {
                if (a in EDIT_COMMANDS) {
                    // Clipboard/history ops operate on the focused pane.
                    const editor = editorApisRef.current.get(focusedPaneRef.current);
                    editor?.focus();
                    document.execCommand(EDIT_COMMANDS[a]!);
                    return;
                }
                switch (a) {
                    case "new-project":
                    case "open-project":
                        await closeThen(() => onBackToTemplates());
                        return;
                    case "import-scrivener":
                        await closeThen(() => onBackToTemplates("import"));
                        return;
                    case "new-document":
                        await createChild("document");
                        return;
                    case "new-folder":
                        await createChild("folder");
                        return;
                    case "save":
                        await save();
                        return;
                    case "save-as": {
                        const name = project ? `${project.name} (${t("copy")}).scri` : `${t("Project")}.scri`;
                        const path = await api.pickSaveFile(t("Save Project As"), name);
                        if (path) {
                            await api.saveProjectAs(path);
                            setStatus(t("Saved as new project"));
                            await refresh();
                        }
                        return;
                    }
                    case "compile":
                        // Pending edits must reach the backend before compiling.
                        editorApisRef.current.forEach((ed) => ed.flush());
                        dialogs.setCompileOpen(true);
                        return;
                    case "preferences":
                        dialogs.setPrefsOpen(true);
                        return;
                    case "composition-mode":
                        if (readOnly && !compositionOpen) {
                            setStatus(t("The project is open read-only."));
                        } else if (compositionOpen) {
                            dialogs.setCompositionOpen(false);
                        } else if (selectedId) {
                            dialogs.setCompositionOpen(true);
                        } else {
                            setStatus(t("Select a document (or folder) to write in composition mode."));
                        }
                        return;
                    case "close-project":
                        await closeThen(onBackToTemplates);
                        return;
                    case "exit":
                        await closeThen(() => api.quitApp());
                        return;
                    case "backups":
                        await flushEditors();
                        dialogs.setBackupsOpen(true);
                        return;
                    case "find":
                    case "search-project":
                    case "project-search":
                        setSearchOpen(true);
                        return;
                    case "find-replace":
                    case "replace":
                        await flushEditors();
                        dialogs.setFindOpen(true);
                        return;
                    case "add-comment": {
                        const editor = editorApisRef.current.get(focusedPaneRef.current);
                        if (!editor || !editor.addComment()) {
                            setStatus(t("Select some text in the Text view to comment on it."));
                        }
                        return;
                    }
                    case "join-lines": {
                        const editor = editorApisRef.current.get(focusedPaneRef.current);
                        if (!editor) {
                            setStatus(t("Open a document in the Text view first."));
                            return;
                        }
                        const n = editor.joinBrokenLines();
                        setStatus(
                            n > 0
                                ? tn(n, "Joined {n} broken line into paragraphs.", "Joined {n} broken lines into paragraphs.")
                                : t("No lines cut at a fixed width were found."),
                        );
                        return;
                    }
                    case "scene-break": {
                        const editor = editorApisRef.current.get(focusedPaneRef.current);
                        if (!editor?.insertSceneBreak(project?.scene_break ?? "")) {
                            setStatus(t("Open a document in the Text view first."));
                        }
                        return;
                    }
                    case "insert-image":
                        if (!editorApisRef.current.get(focusedPaneRef.current)?.insertImage()) {
                            setStatus(t("Open a document in the Text view first."));
                        }
                        return;
                    case "take-snapshot": {
                        const sel = binder.find((d) => d.id === selectedId);
                        if (!sel || isFolderKind(sel.kind)) {
                            setStatus(t("Select a document to take a snapshot of it."));
                            return;
                        }
                        await flushEditors();
                        await api.createSnapshot(sel.id, "");
                        setStatus(t("Snapshot of “{title}” taken. See the Inspector's Snapshots tab.", { title: sel.title }));
                        setReloadToken((n) => n + 1);
                        return;
                    }
                    case "project-targets":
                        await flushEditors();
                        dialogs.setGoalsOpen(true);
                        return;
                    case "writing-stats":
                        await flushEditors();
                        dialogs.setStatsOpen(true);
                        return;
                    case "spelling":
                        dialogs.setSpellingOpen(true);
                        return;
                    case "labels-status":
                        dialogs.setLabelsOpen(true);
                        return;
                    case "timeline":
                        await flushEditors();
                        dialogs.setTimelineOpen(true);
                        return;
                    case "book-view":
                        await flushEditors();
                        dialogs.setTimelineOpen(false);
                        dialogs.setCoverOpen(false);
                        dialogs.setBookOpen(true);
                        return;
                    case "cover":
                        await flushEditors();
                        dialogs.setTimelineOpen(false);
                        dialogs.setBookOpen(false);
                        dialogs.setCoverOpen(true);
                        return;
                    case "book-beside":
                        dialogs.setBookOpen(false);
                        panels.showBook(dialogs.bookOpen || !panels.bookOpen);
                        return;
                    case "relationship-map":
                    case "family-tree":
                    case "sheets":
                    case "place-map":
                    case "world-map":
                        await flushEditors();
                        dialogs.setCompositionOpen(false);
                        dialogs.setTimelineOpen(false);
                        dialogs.setMap({ about: MAPS[a], focus: null });
                        return;
                    case "new-character-sheet":
                    case "new-place-sheet": {
                        const research = binder.find((d) => d.kind === "research_root");
                        if (!research) return;
                        const id = await createSheet(binder, research.id, await currentKind(a === "new-character-sheet" ? "character" : "place"));
                        setExpanded((prev) => new Set(prev).add(research.id));
                        await refresh();
                        selectDoc(id, "research");
                        return;
                    }
                    case "toggle-typewriter":
                        if (prefs) {
                            const on = !prefs.editor.typewriter_mode;
                            await savePrefs({ ...prefs, editor: { ...prefs.editor, typewriter_mode: on } });
                            setStatus(on ? t("Typewriter mode on") : t("Typewriter mode off"));
                        }
                        return;
                    case "toggle-binder":
                        panels.setBinderOpen((v) => {
                            const n = !v;
                            localStorage.setItem(BINDER_OPEN_KEY, n ? "1" : "0");
                            return n;
                        });
                        return;
                    case "toggle-inspector":
                        panels.setInspectorOpen((v) => {
                            const n = !v;
                            localStorage.setItem(INSPECTOR_OPEN_KEY, n ? "1" : "0");
                            return n;
                        });
                        return;
                    case "duplicate":
                        if (selectedId) {
                            await api.duplicateDocument(selectedId);
                            await refresh();
                        }
                        return;
                    case "rename":
                        setStatus(t("Double-click the document title (or a binder row) to rename."));
                        return;
                    case "move-to-trash":
                        if (selectedId) {
                            await api.moveToTrash(selectedId);
                            setSelectedId(null);
                            setSelectedKind(null);
                            await refresh();
                        }
                        return;
                    case "restore":
                        if (selectedId) {
                            await api.restoreFromTrash(selectedId);
                            await refresh();
                        }
                        return;
                    case "delete-permanently":
                        if (selectedId && confirm(t("Delete permanently? This cannot be undone."))) {
                            await api.purgeDocument(selectedId);
                            setSelectedId(null);
                            setSelectedKind(null);
                            await refresh();
                        }
                        return;
                    case "zoom-in":
                        panels.setZoom((z) => Math.min(z + 0.1, 2));
                        return;
                    case "zoom-out":
                        panels.setZoom((z) => Math.max(z - 0.1, 0.5));
                        return;
                    case "zoom-reset":
                        panels.setZoom(1);
                        return;
                    case "about":
                        setStatus(t("ScribeForge {v} — a desktop writing application.", { v: updates.status?.version ?? "" }));
                        return;
                    case "updates":
                        updates.look();
                        return;
                    case "shortcuts":
                        setStatus(
                            t(
                                "Ctrl+S save · Ctrl+N new doc · Ctrl+F find · Ctrl+B/I/U format · Ctrl+Alt+Enter scene break · Ctrl+Shift+B/I panels · Ctrl+Shift+G relationship map · Ctrl+Shift+K place map · Ctrl+Shift+A maps of the world · Ctrl+Shift+P compile · F8 the book · F9 cover · F11 composition · Ctrl+, preferences.",
                            ),
                        );
                        return;
                    case "reset-layout":
                        localStorage.removeItem(BINDER_KEY);
                        localStorage.removeItem(INSPECTOR_KEY);
                        localStorage.removeItem(BOOK_KEY);
                        panels.setBinderWidth(BINDER_DEFAULT_WIDTH);
                        panels.setInspectorWidth(INSPECTOR_DEFAULT_WIDTH);
                        panels.setBookWidth(BOOK_DEFAULT_WIDTH);
                        return;
                    case "word-count":
                    case "project-stats":
                        setStatus(
                            t("{words} words in manuscript · {items} items in binder.", {
                                words: (project?.word_count ?? 0).toLocaleString(getLanguage()),
                                items: binder.length,
                            }),
                        );
                        return;
                    default:
                        return;
                }
            } catch (e) {
                setError(String(e));
            }
        },
        // The handlers above read the latest state through the deps below.
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [selectedId, project, binder, save, compositionOpen, dialogs.bookOpen, panels.bookOpen, panels.showBook, prefs, savePrefs, flushEditors, closeThen, readOnly, updates],
    );

    return action;
}
