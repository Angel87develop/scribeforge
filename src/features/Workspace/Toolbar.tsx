/// Main toolbar: grouped, icon-based access to frequent app-level actions.
///
/// Text-formatting controls live in the per-pane FormatBar (see FormatBar.tsx)
/// so each split editor has its own. This bar handles project, document,
/// clipboard/history, and find actions. At its far right, over the Inspector,
/// the blue "i" shows or hides that panel.

import type { MenuAction } from "./MenuBar";
import {
    IconCopy,
    IconDocument,
    IconExport,
    IconFolder,
    IconInspector,
    IconMaximize,
    IconOpen,
    IconCover,
    IconOpenBook,
    IconPaste,
    IconPlus,
    IconRedo,
    IconPlaceMap,
    IconFamilyTree,
    IconWorldMap,
    IconRelations,
    IconSave,
    IconScissors,
    IconSearch,
    IconSettings,
    IconSheets,
    IconUndo,
} from "../../shared/ui/Icons";
import "./menubar.css";
import { t } from "../../shared/i18n";

interface Props {
    onAction: (action: MenuAction) => void;
    disabledActions: Set<MenuAction>;
    inspectorOpen: boolean;
}

function Tb({
    action,
    title,
    children,
    disabled,
    onClick,
}: {
    action: MenuAction;
    title: string;
    children: React.ReactNode;
    disabled?: boolean;
    onClick: (a: MenuAction) => void;
}) {
    return (
        <button
            className="toolbar-btn"
            title={title}
            aria-label={title}
            disabled={disabled}
            onClick={() => onClick(action)}
        >
            {children}
        </button>
    );
}

export function Toolbar({ onAction, disabledActions, inspectorOpen }: Props) {
    const d = (a: MenuAction) => disabledActions.has(a);
    const inspectorTitle = inspectorOpen
        ? t("Hide Inspector (Ctrl+Shift+I)")
        : t("Show Inspector (Ctrl+Shift+I)");
    return (
        <div className="toolbar" role="toolbar" aria-label={t("Main toolbar")}>
            {/* Project & documents */}
            <div className="toolbar-group">
                <Tb action="new-project" title={t("New Project")} onClick={onAction}>
                    <IconPlus size={16} />
                </Tb>
                <Tb action="open-project" title={t("Open Project (Ctrl+O)")} onClick={onAction}>
                    <IconOpen size={16} />
                </Tb>
                <Tb action="save" title={t("Save (Ctrl+S)")} onClick={onAction}>
                    <IconSave size={16} />
                </Tb>
            </div>
            <div className="toolbar-sep" />
            <div className="toolbar-group">
                <Tb action="new-document" title={t("New Document (Ctrl+N)")} onClick={onAction}>
                    <IconDocument size={16} />
                </Tb>
                <Tb action="new-folder" title={t("New Folder")} onClick={onAction}>
                    <IconFolder size={16} />
                </Tb>
            </div>
            <div className="toolbar-sep" />
            {/* Edit / history */}
            <div className="toolbar-group">
                <Tb action="undo" title={t("Undo (Ctrl+Z)")} disabled={d("undo")} onClick={onAction}>
                    <IconUndo size={16} />
                </Tb>
                <Tb action="redo" title={t("Redo (Ctrl+Y)")} disabled={d("redo")} onClick={onAction}>
                    <IconRedo size={16} />
                </Tb>
                <Tb action="cut" title={t("Cut (Ctrl+X)")} disabled={d("cut")} onClick={onAction}>
                    <IconScissors size={16} />
                </Tb>
                <Tb action="copy" title={t("Copy (Ctrl+C)")} disabled={d("copy")} onClick={onAction}>
                    <IconCopy size={16} />
                </Tb>
                <Tb action="paste" title={t("Paste (Ctrl+V)")} disabled={d("paste")} onClick={onAction}>
                    <IconPaste size={16} />
                </Tb>
            </div>
            <div className="toolbar-sep" />
            {/* Find */}
            <div className="toolbar-group">
                <Tb action="find" title={t("Find (Ctrl+F)")} onClick={onAction}>
                    <IconSearch size={16} />
                </Tb>
            </div>
            <div className="toolbar-sep" />
            {/* Writing & output */}
            <div className="toolbar-group">
                <Tb
                    action="composition-mode"
                    title={t("Composition Mode (F11)")}
                    disabled={d("composition-mode")}
                    onClick={onAction}
                >
                    <IconMaximize size={16} />
                </Tb>
                <Tb action="book-view" title={t("The Book, as it will be printed (F8)")} onClick={onAction}>
                    <IconOpenBook size={16} />
                </Tb>
                <Tb action="cover" title={t("Cover of the book (F9)")} onClick={onAction}>
                    <IconCover size={16} />
                </Tb>
                <Tb action="relationship-map" title={t("Relationship Map (Ctrl+Shift+G)")} onClick={onAction}>
                    <IconRelations size={16} />
                </Tb>
                <Tb action="family-tree" title={t("Family Tree (Ctrl+Shift+Y)")} onClick={onAction}>
                    <IconFamilyTree size={16} />
                </Tb>
                <Tb action="place-map" title={t("Place Map (Ctrl+Shift+K)")} onClick={onAction}>
                    <IconPlaceMap size={16} />
                </Tb>
                <Tb action="world-map" title={t("Maps of the World (Ctrl+Shift+A)")} onClick={onAction}>
                    <IconWorldMap size={16} />
                </Tb>
                <Tb action="sheets" title={t("Sheets of Everything (Ctrl+Shift+E)")} onClick={onAction}>
                    <IconSheets size={16} />
                </Tb>
                <Tb action="compile" title={t("Compile (Ctrl+Shift+P)")} onClick={onAction}>
                    <IconExport size={16} />
                </Tb>
                <Tb action="preferences" title={t("Preferences (Ctrl+,)")} onClick={onAction}>
                    <IconSettings size={16} />
                </Tb>
            </div>
            {/* Inspector: solid while the panel is open, an outline while hidden */}
            <button
                className={`toolbar-btn toolbar-inspector${inspectorOpen ? " open" : ""}`}
                title={inspectorTitle}
                aria-label={t("Inspector")}
                aria-expanded={inspectorOpen}
                aria-controls="inspector-panel"
                onClick={() => onAction("toggle-inspector")}
            >
                <IconInspector size={20} />
            </button>
        </div>
    );
}
