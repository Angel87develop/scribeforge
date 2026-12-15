/// Application menu bar: File / Edit / Insert / View / Documents / Tools /
/// Window / Help.
///
/// Each menu item declares an action id; the Workspace maps ids to real
/// handlers. Items whose action is unavailable in the current state render
/// disabled. Items whose feature is not yet implemented are NOT shown — this
/// bar only exposes working commands. An item may open a second menu beside
/// it, or a panel such as the gallery of scene breaks.

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import "./menubar.css";
import { t } from "../../shared/i18n";

export type MenuAction =
    // File
    | "new-project" | "new-document" | "new-folder" | "open-project" | "open-recent" | "import-scrivener"
    | "save" | "save-as" | "backups" | "compile" | "close-project" | "exit"
    // Edit
    | "undo" | "redo" | "cut" | "copy" | "paste" | "select-all"
    | "find" | "find-next" | "find-prev" | "replace" | "search-project" | "find-replace" | "add-comment"
    // Insert
    | "scene-break" | "insert-image"
    // View
    | "toggle-binder" | "toggle-inspector" | "toggle-format-bar"
    | "view-editor" | "focus-mode" | "composition-mode" | "zoom-in" | "zoom-out" | "zoom-reset"
    | "book-view" | "book-beside" | "cover" | "toggle-typewriter" | "timeline" | "relationship-map" | "family-tree" | "sheets" | "place-map" | "world-map"
    // Documents
    | "duplicate" | "rename" | "move-to-trash" | "restore" | "delete-permanently" | "take-snapshot"
    | "new-character-sheet" | "new-place-sheet"
    // Format
    | "bold" | "italic" | "underline" | "strikethrough"
    | "align-left" | "align-center" | "align-right" | "align-justify"
    | "list-bullet" | "list-ordered"
    | "paragraph-formatting" | "join-lines"
    // Tools
    | "project-search" | "word-count" | "project-stats" | "preferences"
    | "project-targets" | "writing-stats" | "spelling" | "labels-status"
    // Window
    | "reset-layout"
    // Help
    | "about" | "shortcuts" | "updates";

export interface MenuItemDef {
    action?: MenuAction;
    /** English; translated when drawn. */
    label: string;
    shortcut?: string;
    separator?: boolean;
    disabled?: boolean;
    /** Drawn beside the label. */
    preview?: ReactNode;
    /** A second menu beside this item, opened by hovering it. */
    submenu?: MenuItemDef[];
    /** A panel beside this item, opened by hovering it. Receives what closes
     *  the whole menu. */
    panel?: (close: () => void) => ReactNode;
    /** Width of the panel; by default, all the room there is. */
    panelWidth?: number;
}

export interface MenuDef {
    /** English; translated when drawn. */
    label: string;
    items: MenuItemDef[];
}

interface Props {
    menus: MenuDef[];
    onAction: (action: MenuAction) => void;
}

export function MenuBar({ menus, onAction }: Props) {
    const [open, setOpen] = useState<number | null>(null);
    const ref = useRef<HTMLDivElement>(null);

    useEffect(() => {
        function onDown(e: MouseEvent) {
            if (ref.current && !ref.current.contains(e.target as Node)) {
                setOpen(null);
            }
        }
        function onKey(e: KeyboardEvent) {
            if (e.key === "Escape") setOpen(null);
        }
        document.addEventListener("mousedown", onDown);
        document.addEventListener("keydown", onKey);
        return () => {
            document.removeEventListener("mousedown", onDown);
            document.removeEventListener("keydown", onKey);
        };
    }, []);

    return (
        <div className="menubar" ref={ref}>
            {menus.map((menu, i) => (
                <div key={menu.label} className="menubar-item">
                    <button
                        className={`menubar-button${open === i ? " open" : ""}`}
                        onClick={() => setOpen(open === i ? null : i)}
                        onMouseEnter={() => {
                            if (open !== null) setOpen(i);
                        }}
                    >
                        {t(menu.label)}
                    </button>
                    {open === i && (
                        <div className="menubar-dropdown">
                            <MenuEntries items={menu.items} onAction={onAction} onClose={() => setOpen(null)} />
                        </div>
                    )}
                </div>
            ))}
        </div>
    );
}

interface EntriesProps {
    items: MenuItemDef[];
    onAction: (action: MenuAction) => void;
    /** Close the whole menu. */
    onClose: () => void;
}

function MenuEntries({ items, onAction, onClose }: EntriesProps) {
    /** Label of the item whose submenu or panel is open. */
    const [open, setOpen] = useState<string | null>(null);

    return items.map((item, j) => {
        if (item.separator) return <div key={`sep-${j}`} className="menubar-sep" />;
        const nested = !!(item.submenu || item.panel);
        const isOpen = nested && open === item.label;
        return (
            <div key={item.action ?? item.label} className="menubar-nest" onMouseEnter={() => setOpen(nested ? item.label : null)}>
                <button
                    className={`menubar-entry${isOpen ? " open" : ""}`}
                    disabled={item.disabled}
                    aria-haspopup={nested || undefined}
                    aria-expanded={nested ? isOpen : undefined}
                    onClick={() => {
                        if (item.action) {
                            onClose();
                            onAction(item.action);
                        } else if (nested) {
                            setOpen(item.label);
                        }
                    }}
                >
                    <span className="menubar-entry-label">{t(item.label)}</span>
                    {item.preview && <span className="menubar-entry-preview">{item.preview}</span>}
                    {item.shortcut && <span className="menubar-entry-shortcut">{item.shortcut}</span>}
                    {nested && (
                        <span className="menubar-entry-arrow" aria-hidden="true">
                            ›
                        </span>
                    )}
                </button>
                {isOpen && item.submenu && (
                    <div className="menubar-dropdown menubar-submenu">
                        <MenuEntries items={item.submenu} onAction={onAction} onClose={onClose} />
                    </div>
                )}
                {isOpen && item.panel && <MenuPanel width={item.panelWidth}>{item.panel(onClose)}</MenuPanel>}
            </div>
        );
    });
}

const PANEL = { minWidth: 600, maxWidth: 1000, maxHeight: 720, gap: 4, edge: 10 };

/** Takes the room left beside the item that opens it, down to the bottom of
 *  the window. In a narrow window it covers part of the menu. */
function MenuPanel({ width: fixed, children }: { width?: number; children: ReactNode }) {
    const ref = useRef<HTMLDivElement>(null);
    const [box, setBox] = useState<CSSProperties | null>(null);

    useLayoutEffect(() => {
        const item = ref.current?.parentElement?.getBoundingClientRect();
        if (!item) return;
        const room = window.innerWidth - item.right - PANEL.gap - PANEL.edge;
        const wanted = fixed ?? Math.min(Math.max(room, PANEL.minWidth), PANEL.maxWidth);
        const width = Math.min(wanted, window.innerWidth - PANEL.edge * 2);
        const left = Math.min(item.right + PANEL.gap, window.innerWidth - PANEL.edge - width);
        const top = item.top - 6;
        const height = Math.min(window.innerHeight - top - PANEL.edge, PANEL.maxHeight);
        setBox({ left, top, width, height });
    }, [fixed]);

    return (
        <div ref={ref} className="menubar-panel" style={box ?? undefined}>
            {box && children}
        </div>
    );
}
