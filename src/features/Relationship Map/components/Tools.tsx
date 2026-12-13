/// The bar at the bottom: how the pointer works, and what can be added.
/// Things are added with a click, in the middle of the map, or dragged to
/// their place.

import { useRef, type CSSProperties, type ReactNode } from "react";
import { t } from "../../../shared/i18n";
import {
    IconCursor,
    IconEraser,
    IconHand,
    IconHelp,
    IconImage,
    IconNote,
    IconPalette,
    IconPen,
    IconQuote,
    IconRedo,
    IconShapes,
    IconTasks,
    IconText,
    IconUndo,
} from "../../../shared/ui/Icons";
import { carry } from "../lib/follow";
import { INK_COLORS, PALETTES, PEN_SIZES, SHAPE_PATHS, SHAPES, type NewItem } from "../lib/items";
import { useSubject, type Subject } from "../lib/subjects";
import type { Tool } from "../hooks/useGestures";
import { Popover } from "./Popover";
import { Swatches } from "./Swatches";

export interface Pen {
    color: string;
    size: number;
}

interface Props {
    /** What the panels cover at each side of the canvas. */
    left: number;
    right: number;
    /** Of the canvas. */
    width: number;
    tool: Tool;
    onTool: (tool: Tool) => void;
    pen: Pen;
    onPen: (pen: Pen) => void;
    /** Without a place (in pixels of the window) it goes to the middle. */
    onAdd: (kind: NewItem, variant?: number, at?: { x: number; y: number }) => void;
    onImages: (files: File[]) => void;
    canUndo: boolean;
    canRedo: boolean;
    onUndo: () => void;
    onRedo: () => void;
}

const TOOLS: { id: Tool; name: string; icon: ReactNode }[] = [
    { id: "hand", name: "Move around (H)", icon: <IconHand size={17} /> },
    { id: "select", name: "Select (V)", icon: <IconCursor size={17} /> },
    { id: "draw", name: "Draw (P)", icon: <IconPen size={17} /> },
    { id: "erase", name: "Erase drawings (E)", icon: <IconEraser size={17} /> },
];

const shortcuts = (words: Subject["words"]): [keys: string, what: string][] => [
    ["Wheel", "Zoom in and out"],
    ["Space + drag", "Move around with any tool"],
    ["Shift + drag", "Select everything in a box"],
    ["Drag a dot", words.joinHelp],
    ["Drag a name", "Bend the line"],
    ["Double-click", "Write, or add a note"],
    ["Arrows", "Move what is selected"],
    ["Ctrl + D", "Duplicate"],
    ["Ctrl + C / V", "Copy and paste"],
    ["Delete", words.deleteHelp],
    ["Ctrl + Z / Y", "Undo and redo"],
    ["Ctrl + F", "Find"],
    ["Ctrl + 0", "See the whole map"],
    ["Escape", "Let go"],
    [words.closeKeys, "Close the map"],
];

/** Half the width of the bar. */
const HALF = 272;

export function Tools({ left, right, width, tool, onTool, pen, onPen, onAdd, onImages, canUndo, canRedo, onUndo, onRedo }: Props) {
    const { words } = useSubject();
    const files = useRef<HTMLInputElement>(null);
    // In the middle, moved only when the panel on the right needs the room.
    const middle = Math.max(Math.min((left + width - 12) / 2, width - right - HALF), (left + width - right) / 2);

    const adding = (kind: NewItem, name: string, variant?: number, after?: () => void) => ({
        onPointerDown: (e: React.PointerEvent) =>
            carry(e, name, {
                click: () => {
                    onAdd(kind, variant);
                    after?.();
                },
                drop: (x, y) => {
                    onAdd(kind, variant, { x, y });
                    after?.();
                },
            }),
        // A key press, which comes without a pointer.
        onClick: (e: React.MouseEvent) => {
            if (e.detail !== 0) return;
            onAdd(kind, variant);
            after?.();
        },
    });
    const add = (kind: NewItem, name: string, icon: ReactNode) => (
        <button type="button" className="rm-button" title={name} aria-label={name} {...adding(kind, name)}>
            {icon}
        </button>
    );

    return (
        <div className="rm-tools-root" style={{ left: middle, maxWidth: width - left - right }}>
            {tool === "draw" && (
                <div className="rm-float rm-pen">
                    <Swatches colors={INK_COLORS} value={pen.color} onChange={(color) => onPen({ ...pen, color })} />
                    <span className="rm-sep" />
                    {PEN_SIZES.map((size) => (
                        <button
                            key={size}
                            type="button"
                            className={`rm-button${pen.size === size ? " active" : ""}`}
                            aria-pressed={pen.size === size}
                            aria-label={t("Width {n}", { n: size })}
                            onClick={() => onPen({ ...pen, size })}
                        >
                            <i className="rm-pen-size" style={{ width: size + 3, height: size + 3 }} />
                        </button>
                    ))}
                </div>
            )}
            <div className="rm-float rm-tools" role="toolbar" aria-label={t("Map tools")}>
                {TOOLS.map(({ id, name, icon }) => (
                    <button
                        key={id}
                        type="button"
                        className={`rm-button${tool === id ? " active" : ""}`}
                        title={t(name)}
                        aria-label={t(name)}
                        aria-pressed={tool === id}
                        onClick={() => onTool(id)}
                    >
                        {icon}
                    </button>
                ))}
                <span className="rm-sep" />
                {add("note", t("Note (N)"), <IconNote size={17} />)}
                {add("text", t("Text (T)"), <IconText size={17} />)}
                {add("quote", t("Quote"), <IconQuote size={17} />)}
                {add("tasks", t("To-do list"), <IconTasks size={17} />)}
                <Popover title={t("Shapes")} icon={<IconShapes size={17} />} side="up">
                    {(close) => (
                        <div className="rm-shapes">
                            {SHAPES.map((s, i) => (
                                <button key={s.id} type="button" title={t(s.name)} aria-label={t(s.name)} {...adding("shape", t(s.name), i, close)}>
                                    <ShapeIcon id={s.id} />
                                </button>
                            ))}
                        </div>
                    )}
                </Popover>
                <Popover title={t("Colour palettes")} icon={<IconPalette size={17} />} side="up">
                    {(close) => (
                        <div className="rm-palettes">
                            {PALETTES.map((p, i) => (
                                <button key={p.name} type="button" {...adding("palette", t(p.name), i, close)}>
                                    <span className="rm-palette-strip">
                                        {p.colors.map((c) => (
                                            <i key={c} style={{ "--swatch": c } as CSSProperties} />
                                        ))}
                                    </span>
                                    {t(p.name)}
                                </button>
                            ))}
                        </div>
                    )}
                </Popover>
                <button
                    type="button"
                    className="rm-button"
                    title={t("Picture")}
                    aria-label={t("Picture")}
                    onClick={() => files.current?.click()}
                >
                    <IconImage size={17} />
                </button>
                <input
                    ref={files}
                    type="file"
                    accept="image/*"
                    multiple
                    hidden
                    onChange={(e) => {
                        onImages([...(e.target.files ?? [])]);
                        e.target.value = "";
                    }}
                />
                <span className="rm-sep" />
                <button type="button" className="rm-button" title={t("Undo (Ctrl+Z)")} aria-label={t("Undo (Ctrl+Z)")} disabled={!canUndo} onClick={onUndo}>
                    <IconUndo size={17} />
                </button>
                <button type="button" className="rm-button" title={t("Redo (Ctrl+Y)")} aria-label={t("Redo (Ctrl+Y)")} disabled={!canRedo} onClick={onRedo}>
                    <IconRedo size={17} />
                </button>
                <Popover title={t("Keyboard and mouse")} icon={<IconHelp size={17} />} side="up">
                    {() => (
                        <dl className="rm-shortcuts">
                            {shortcuts(words).map(([keys, what]) => (
                                <div key={keys}>
                                    <dt>{t(keys)}</dt>
                                    <dd>{t(what)}</dd>
                                </div>
                            ))}
                        </dl>
                    )}
                </Popover>
            </div>
        </div>
    );
}

export function ShapeIcon({ id, size = 24 }: { id: string; size?: number }) {
    return (
        <svg width={size} height={size} viewBox="-6 -6 112 112" fill="none" stroke="currentColor" strokeWidth={7} strokeLinejoin="round" aria-hidden="true">
            {id === "ellipse" ? (
                <ellipse cx="50" cy="50" rx="49" ry="38" />
            ) : SHAPE_PATHS[id] ? (
                <path d={SHAPE_PATHS[id]} />
            ) : (
                <rect x="1" y="14" width="98" height="72" rx={id === "rounded" ? 22 : 1} />
            )}
        </svg>
    );
}
