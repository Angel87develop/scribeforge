/// The menu bar definition and the rules that disable its items. Pure
/// functions: the workspace calls them with the current state.

import type { ReactNode } from "react";
import type { DocumentMetaDto } from "../../shared/ipc";
import type { MenuAction, MenuDef } from "./MenuBar";
import { isFolderKind, isRootKind } from "./model";

export interface MenuState {
    binderOpen: boolean;
    inspectorOpen: boolean;
    /** The page of the book is beside the text. */
    bookOpen: boolean;
    hasEditor: boolean;
    typewriterOn: boolean;
    disabledActions: Set<MenuAction>;
    sceneBreak: {
        /** The design in use, drawn. */
        preview: ReactNode;
        gallery: (close: () => void) => ReactNode;
    };
    /** The styles of quote, to choose one. */
    quotePanel: (close: () => void) => ReactNode;
}

/** Which actions make no sense for the current selection. */
export function computeDisabledActions(
    selectedId: string | null,
    selected: DocumentMetaDto | null,
    hasEditor: boolean,
): Set<MenuAction> {
    const inTrash = selected?.in_trash ?? false;
    const isRootSel = selected ? isRootKind(selected.kind) : false;
    const s = new Set<MenuAction>();
    if (!hasEditor) {
        for (const a of ["undo", "redo", "cut", "copy", "paste", "select-all"] as MenuAction[]) {
            s.add(a);
        }
    }
    if (!selectedId || isRootSel || !inTrash) s.add("restore");
    if (!selectedId || isRootSel || inTrash) s.add("move-to-trash");
    if (!selectedId || isRootSel) s.add("delete-permanently");
    if (!selectedId || isRootSel) s.add("duplicate");
    if (!selectedId || isRootSel) s.add("rename");
    if (!selectedId || inTrash) s.add("composition-mode");
    if (!selected || isFolderKind(selected.kind)) s.add("take-snapshot");
    return s;
}

export function buildMenus({
    binderOpen,
    inspectorOpen,
    bookOpen,
    hasEditor,
    typewriterOn,
    disabledActions,
    sceneBreak,
    quotePanel,
}: MenuState): MenuDef[] {
    return [
        {
            label: "File",
            items: [
                { label: "New Project", action: "new-project" },
                { label: "New Document", action: "new-document", shortcut: "Ctrl+N" },
                { label: "New Folder", action: "new-folder" },
                { separator: true, label: "" },
                { label: "Open Project…", action: "open-project", shortcut: "Ctrl+O" },
                { label: "Import from Scrivener…", action: "import-scrivener" },
                { separator: true, label: "" },
                { label: "Save", action: "save", shortcut: "Ctrl+S" },
                { label: "Save As…", action: "save-as" },
                { label: "Backups…", action: "backups" },
                { separator: true, label: "" },
                { label: "Compile…", action: "compile", shortcut: "Ctrl+Shift+P" },
                { separator: true, label: "" },
                { label: "Close Project", action: "close-project" },
                { label: "Exit", action: "exit", shortcut: "Alt+F4" },
            ],
        },
        {
            label: "Edit",
            items: [
                { label: "Undo", action: "undo", shortcut: "Ctrl+Z", disabled: !hasEditor },
                { label: "Redo", action: "redo", shortcut: "Ctrl+Y", disabled: !hasEditor },
                { separator: true, label: "" },
                { label: "Cut", action: "cut", shortcut: "Ctrl+X", disabled: !hasEditor },
                { label: "Copy", action: "copy", shortcut: "Ctrl+C", disabled: !hasEditor },
                { label: "Paste", action: "paste", shortcut: "Ctrl+V", disabled: !hasEditor },
                { label: "Select All", action: "select-all", shortcut: "Ctrl+A", disabled: !hasEditor },
                { separator: true, label: "" },
                { label: "Find…", action: "find", shortcut: "Ctrl+F" },
                { label: "Find and Replace…", action: "find-replace", shortcut: "Ctrl+H" },
                { label: "Search Project…", action: "search-project", shortcut: "Ctrl+Shift+F" },
                { separator: true, label: "" },
                { label: "Add Comment", action: "add-comment", shortcut: "Ctrl+Shift+M", disabled: !hasEditor },
                { label: "Join Broken Lines", action: "join-lines", disabled: !hasEditor },
            ],
        },
        {
            label: "Insert",
            items: [
                {
                    // Never disabled: folders have editors too (continuous
                    // text), and a style can be chosen without one.
                    label: "Scene Breaker",
                    action: "scene-break",
                    shortcut: "Ctrl+Alt+Enter",
                    submenu: [{ label: "Style", preview: sceneBreak.preview, panel: sceneBreak.gallery }],
                },
                { label: "Quote", panel: quotePanel, panelWidth: 340 },
                { label: "Image…", action: "insert-image" },
            ],
        },
        {
            label: "View",
            items: [
                { label: binderOpen ? "Hide Binder" : "Show Binder", action: "toggle-binder", shortcut: "Ctrl+Shift+B" },
                { label: inspectorOpen ? "Hide Inspector" : "Show Inspector", action: "toggle-inspector", shortcut: "Ctrl+Shift+I" },
                { separator: true, label: "" },
                { label: "Composition Mode", action: "composition-mode", shortcut: "F11", disabled: disabledActions.has("composition-mode") },
                {
                    label: typewriterOn ? "✓ Typewriter Mode" : "Typewriter Mode",
                    action: "toggle-typewriter",
                    shortcut: "Ctrl+Shift+T",
                },
                { separator: true, label: "" },
                { label: "The Book", action: "book-view", shortcut: "F8" },
                { label: bookOpen ? "✓ Page beside the Text" : "Page beside the Text", action: "book-beside", shortcut: "Shift+F8" },
                { label: "Cover of the Book", action: "cover", shortcut: "F9" },
                { separator: true, label: "" },
                { label: "Timeline", action: "timeline", shortcut: "Ctrl+Shift+L" },
                { label: "Relationship Map", action: "relationship-map", shortcut: "Ctrl+Shift+G" },
                { label: "Family Tree", action: "family-tree", shortcut: "Ctrl+Shift+Y" },
                { label: "Sheets of Everything", action: "sheets", shortcut: "Ctrl+Shift+E" },
                { label: "Place Map", action: "place-map", shortcut: "Ctrl+Shift+K" },
                { label: "Maps of the World", action: "world-map", shortcut: "Ctrl+Shift+A" },
                { separator: true, label: "" },
                { label: "Zoom In", action: "zoom-in", shortcut: "Ctrl+=" },
                { label: "Zoom Out", action: "zoom-out", shortcut: "Ctrl+-" },
                { label: "Reset Zoom", action: "zoom-reset" },
                { separator: true, label: "" },
                { label: "Reset Layout", action: "reset-layout" },
            ],
        },
        {
            label: "Documents",
            items: [
                { label: "New Document", action: "new-document", shortcut: "Ctrl+N" },
                { label: "New Folder", action: "new-folder" },
                { separator: true, label: "" },
                { label: "Rename", action: "rename", disabled: disabledActions.has("rename") },
                { label: "Duplicate", action: "duplicate", shortcut: "Ctrl+Shift+D", disabled: disabledActions.has("duplicate") },
                { label: "Take Snapshot", action: "take-snapshot", shortcut: "Ctrl+5", disabled: disabledActions.has("take-snapshot") },
                { separator: true, label: "" },
                { label: "New Character Sheet", action: "new-character-sheet" },
                { label: "New Place Sheet", action: "new-place-sheet" },
                { separator: true, label: "" },
                { label: "Move to Trash", action: "move-to-trash", disabled: disabledActions.has("move-to-trash") },
                { label: "Restore", action: "restore", disabled: disabledActions.has("restore") },
                { label: "Delete Permanently", action: "delete-permanently", disabled: disabledActions.has("delete-permanently") },
            ],
        },
        {
            label: "Tools",
            items: [
                { label: "Search Project…", action: "project-search", shortcut: "Ctrl+Shift+F" },
                { label: "Find and Replace…", action: "find-replace", shortcut: "Ctrl+H" },
                { separator: true, label: "" },
                { label: "Project Targets…", action: "project-targets" },
                { label: "Writing Statistics…", action: "writing-stats" },
                { label: "Spelling…", action: "spelling" },
                { label: "Labels and Status…", action: "labels-status" },
                { label: "Timeline", action: "timeline", shortcut: "Ctrl+Shift+L" },
                { separator: true, label: "" },
                { label: "Word Count", action: "word-count" },
                { label: "Project Statistics", action: "project-stats" },
                { separator: true, label: "" },
                { label: "Preferences…", action: "preferences", shortcut: "Ctrl+," },
            ],
        },
        {
            label: "Window",
            items: [{ label: "Reset Layout", action: "reset-layout" }],
        },
        {
            label: "Help",
            items: [
                { label: "Keyboard Shortcuts", action: "shortcuts" },
                { label: "Look for New Versions…", action: "updates" },
                { label: "About ScribeForge", action: "about" },
            ],
        },
    ];
}
