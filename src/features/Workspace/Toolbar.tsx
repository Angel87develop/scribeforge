/// Main toolbar: the project, document, history and find actions as icons,
/// then the places of the project by name: composition mode, the story
/// tools (timeline, maps, family tree, sheets) and the book (the printed
/// book, its cover, compile). At its far right the Preferences and the
/// Inspector, which shows the panel's state like a switch.
///
/// Text formatting lives in the per-pane FormatBar (see FormatBar.tsx).
///
/// Nothing hides behind a scroll: when the window is too narrow for every
/// label, the bar gives way one step at a time (see `LEVELS`): first cut,
/// copy and paste go (they stay in the Edit menu and on Ctrl+X/C/V), then
/// the story tools fold into one "Story" menu, then the book ones into
/// "Book", and last the remaining labels become icons. The menus list each
/// tool with a line about what it is for.

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import type { MenuAction } from "./MenuBar";
import {
    IconChevronDown,
    IconCopy,
    IconCover,
    IconDocument,
    IconExport,
    IconFamilyTree,
    IconFolder,
    IconInspector,
    IconMaximize,
    IconOpen,
    IconOpenBook,
    IconPaste,
    IconPlaceMap,
    IconPlus,
    IconRedo,
    IconRelations,
    IconSave,
    IconScissors,
    IconSearch,
    IconSettings,
    IconSheets,
    IconTimeline,
    IconUndo,
    IconWorldMap,
} from "../../shared/ui/Icons";
import "./menubar.css";
import { t, useLanguage } from "../../shared/i18n";

interface Props {
    onAction: (action: MenuAction) => void;
    disabledActions: Set<MenuAction>;
    inspectorOpen: boolean;
}

/** A tool with a name: on the bar, or in the menu its group folds into. */
interface Tool {
    action: MenuAction;
    icon: ReactNode;
    /** The short word on the bar. */
    label: string;
    /** The full name in the menu. */
    name: string;
    /** One line about what it is for, in the menu and the tooltip. */
    about: string;
    shortcut: string;
}

/** How far the bar has given way; see the file comment. */
const LEVELS = {
    full: 0,
    noClipboard: 1,
    storyMenu: 2,
    bookMenu: 3,
    iconsOnly: 4,
} as const;
const LAST_LEVEL = LEVELS.iconsOnly;

function storyTools(): Tool[] {
    return [
        {
            action: "timeline",
            icon: <IconTimeline size={16} />,
            label: t("Timeline"),
            name: t("Timeline"),
            about: t("The events of the story in order"),
            shortcut: "Ctrl+Shift+L",
        },
        {
            action: "relationship-map",
            icon: <IconRelations size={16} />,
            label: t("Relationships"),
            name: t("Relationship Map"),
            about: t("Who is joined to whom, and how"),
            shortcut: "Ctrl+Shift+G",
        },
        {
            action: "family-tree",
            icon: <IconFamilyTree size={16} />,
            label: t("Family"),
            name: t("Family Tree"),
            about: t("Families and their generations"),
            shortcut: "Ctrl+Shift+Y",
        },
        {
            action: "place-map",
            icon: <IconPlaceMap size={16} />,
            label: t("Places"),
            name: t("Place Map"),
            about: t("Where the story happens"),
            shortcut: "Ctrl+Shift+K",
        },
        {
            action: "world-map",
            icon: <IconWorldMap size={16} />,
            label: t("World"),
            name: t("Maps of the World"),
            about: t("Draw the lands of the story"),
            shortcut: "Ctrl+Shift+A",
        },
        {
            action: "sheets",
            icon: <IconSheets size={16} />,
            label: t("Sheets"),
            name: t("Sheets of Everything"),
            about: t("Characters, places and things, sheet by sheet"),
            shortcut: "Ctrl+Shift+E",
        },
    ];
}

function bookTools(): Tool[] {
    return [
        {
            action: "book-view",
            icon: <IconOpenBook size={16} />,
            label: t("The Book"),
            name: t("The Book"),
            about: t("The pages as they will be printed"),
            shortcut: "F8",
        },
        {
            action: "cover",
            icon: <IconCover size={16} />,
            label: t("Cover"),
            name: t("Cover of the Book"),
            about: t("Front, spine and back"),
            shortcut: "F9",
        },
        {
            action: "compile",
            icon: <IconExport size={16} />,
            label: t("Compile"),
            name: t("Compile"),
            about: t("Export to PDF, Word, EPUB and more"),
            shortcut: "Ctrl+Shift+P",
        },
    ];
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
    children: ReactNode;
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

/** A tool on the bar: its icon and its name. */
function ToolButton({ tool, onClick }: { tool: Tool; onClick: (a: MenuAction) => void }) {
    return (
        <button
            className="toolbar-btn labeled"
            title={`${tool.name} (${tool.shortcut}) — ${tool.about}`}
            onClick={() => onClick(tool.action)}
        >
            {tool.icon}
            <span className="toolbar-btn-label">{tool.label}</span>
        </button>
    );
}

/** A group folded into one button with a menu. */
function ToolMenu({
    label,
    icon,
    tools,
    onClick,
}: {
    label: string;
    icon: ReactNode;
    tools: Tool[];
    onClick: (a: MenuAction) => void;
}) {
    const [at, setAt] = useState<{ left: number; top: number } | null>(null);
    const close = useCallback(() => setAt(null), []);
    useEffect(() => {
        if (!at) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key === "Escape") close();
        };
        window.addEventListener("keydown", onKey);
        window.addEventListener("resize", close);
        return () => {
            window.removeEventListener("keydown", onKey);
            window.removeEventListener("resize", close);
        };
    }, [at, close]);
    return (
        <>
            <button
                className={`toolbar-btn labeled toolbar-menu-btn${at ? " open" : ""}`}
                aria-haspopup="menu"
                aria-expanded={!!at}
                title={tools.map((tool) => tool.name).join(" · ")}
                onClick={(e) => {
                    if (at) return close();
                    const r = e.currentTarget.getBoundingClientRect();
                    setAt({ left: Math.min(r.left, window.innerWidth - 350), top: r.bottom + 4 });
                }}
            >
                {icon}
                <span className="toolbar-btn-label">{label}</span>
                <IconChevronDown size={12} className="toolbar-menu-caret" />
            </button>
            {at && (
                <>
                    <div className="tool-menu-backdrop" onMouseDown={close} />
                    <div className="tool-menu" role="menu" style={at}>
                        {tools.map((tool) => (
                            <button
                                key={tool.action}
                                className="tool-menu-item"
                                role="menuitem"
                                onClick={() => {
                                    close();
                                    onClick(tool.action);
                                }}
                            >
                                <span className="tool-menu-icon">{tool.icon}</span>
                                <span className="tool-menu-text">
                                    <span className="tool-menu-name">{tool.name}</span>
                                    <span className="tool-menu-about">{tool.about}</span>
                                </span>
                                <span className="tool-menu-shortcut">{tool.shortcut}</span>
                            </button>
                        ))}
                    </div>
                </>
            )}
        </>
    );
}

/** The width the bar's items take side by side, without the spacer. */
function contentWidth(bar: HTMLElement): number {
    const style = getComputedStyle(bar);
    let width = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight);
    const items = Array.from(bar.children) as HTMLElement[];
    for (const item of items) {
        if (item.classList.contains("toolbar-spacer")) continue;
        const s = getComputedStyle(item);
        width += item.getBoundingClientRect().width + parseFloat(s.marginLeft) + parseFloat(s.marginRight);
    }
    return width + parseFloat(style.columnGap || "0") * Math.max(0, items.length - 1);
}

/** The level the bar can afford, measured on every resize. */
function useFitLevel(barRef: React.RefObject<HTMLDivElement>) {
    const [level, setLevel] = useState<number>(LEVELS.full);
    // The width each level needed when it was last shown.
    const needs = useRef<number[]>([]);
    // Other words take other widths: measure again from the start.
    const language = useLanguage();
    const shownLanguage = useRef(language);
    useEffect(() => {
        if (shownLanguage.current === language) return;
        shownLanguage.current = language;
        needs.current = [];
        setLevel(LEVELS.full);
    }, [language]);
    useLayoutEffect(() => {
        const bar = barRef.current;
        if (!bar) return;
        const fit = () => {
            const room = bar.clientWidth;
            const need = contentWidth(bar);
            needs.current[level] = need;
            if (need > room + 0.5 && level < LAST_LEVEL) setLevel(level + 1);
            else if (level > 0 && (needs.current[level - 1] ?? Infinity) <= room) setLevel(level - 1);
        };
        fit();
        const observer = new ResizeObserver(fit);
        observer.observe(bar);
        return () => observer.disconnect();
    }, [level, barRef]);
    return level;
}

export function Toolbar({ onAction, disabledActions, inspectorOpen }: Props) {
    const d = (a: MenuAction) => disabledActions.has(a);
    const barRef = useRef<HTMLDivElement>(null);
    const level = useFitLevel(barRef);
    const inspectorTitle = inspectorOpen
        ? t("Hide Inspector (Ctrl+Shift+I)")
        : t("Show Inspector (Ctrl+Shift+I)");
    const story = storyTools();
    const book = bookTools();
    return (
        <div className="toolbar" role="toolbar" aria-label={t("Main toolbar")} ref={barRef}>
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
                {level < LEVELS.noClipboard && (
                    <>
                        <Tb action="cut" title={t("Cut (Ctrl+X)")} disabled={d("cut")} onClick={onAction}>
                            <IconScissors size={16} />
                        </Tb>
                        <Tb action="copy" title={t("Copy (Ctrl+C)")} disabled={d("copy")} onClick={onAction}>
                            <IconCopy size={16} />
                        </Tb>
                        <Tb action="paste" title={t("Paste (Ctrl+V)")} disabled={d("paste")} onClick={onAction}>
                            <IconPaste size={16} />
                        </Tb>
                    </>
                )}
                <Tb action="find" title={t("Find (Ctrl+F)")} onClick={onAction}>
                    <IconSearch size={16} />
                </Tb>
            </div>
            <div className="toolbar-sep" />
            {/* Writing */}
            <div className="toolbar-group">
                <button
                    className={`toolbar-btn${level < LEVELS.iconsOnly ? " labeled" : ""}`}
                    title={t("Composition Mode (F11)")}
                    aria-label={t("Composition Mode (F11)")}
                    disabled={d("composition-mode")}
                    onClick={() => onAction("composition-mode")}
                >
                    <IconMaximize size={16} />
                    {level < LEVELS.iconsOnly && <span className="toolbar-btn-label">{t("Composition")}</span>}
                </button>
            </div>
            <div className="toolbar-sep" />
            {/* The story */}
            {level < LEVELS.storyMenu ? (
                <div className="toolbar-group" role="group" aria-label={t("Story")}>
                    {story.map((tool) => (
                        <ToolButton key={tool.action} tool={tool} onClick={onAction} />
                    ))}
                </div>
            ) : (
                <div className="toolbar-group">
                    <ToolMenu label={t("Story")} icon={<IconRelations size={16} />} tools={story} onClick={onAction} />
                </div>
            )}
            <div className="toolbar-sep" />
            {/* The book */}
            {level < LEVELS.bookMenu ? (
                <div className="toolbar-group" role="group" aria-label={t("Book")}>
                    {book.map((tool) => (
                        <ToolButton key={tool.action} tool={tool} onClick={onAction} />
                    ))}
                </div>
            ) : (
                <div className="toolbar-group">
                    <ToolMenu label={t("Book")} icon={<IconOpenBook size={16} />} tools={book} onClick={onAction} />
                </div>
            )}
            <div className="toolbar-spacer" />
            <div className="toolbar-group">
                <Tb action="preferences" title={t("Preferences (Ctrl+,)")} onClick={onAction}>
                    <IconSettings size={16} />
                </Tb>
                {/* Inspector: pressed while the panel is open */}
                <button
                    className={`toolbar-btn toolbar-inspector${level < LEVELS.iconsOnly ? " labeled" : ""}${inspectorOpen ? " open" : ""}`}
                    title={inspectorTitle}
                    aria-label={t("Inspector")}
                    aria-pressed={inspectorOpen}
                    aria-controls="inspector-panel"
                    onClick={() => onAction("toggle-inspector")}
                >
                    <IconInspector size={18} />
                    {level < LEVELS.iconsOnly && <span className="toolbar-btn-label">{t("Inspector")}</span>}
                </button>
            </div>
        </div>
    );
}
