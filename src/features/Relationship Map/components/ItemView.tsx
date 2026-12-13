/// One of the things pinned around the cards. Double-click to write in
/// it; what changes is handed over with `onPatch`.

import { memo, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { DocumentMetaDto, ItemOf, MapItem, MapTask } from "../../../shared/ipc";
import { t, tn } from "../../../shared/i18n";
import { artwork } from "../../../shared/ui/artwork";
import { IconCheck, IconClose, IconDocument, IconFolder, IconOpen, IconPlus } from "../../../shared/ui/Icons";
import { DocIcon } from "../../Binder/DocIcons";
import { displayTitle, isFolderKind } from "../../Binder/binderTree";
import { findQuoteStyle } from "../../Quotes/styles";
import { loadedTextImage, loadTextImage } from "../../Text Images/lib/imageStore";
import { strokePath, type Box } from "../lib/geometry";
import { isLight, SHAPE_PATHS } from "../lib/items";
import { JoinDots } from "./MapCard";
import "../../Quotes/quotes.css";

export type Patch = (id: string, patch: Partial<MapItem>) => void;

interface Props {
    item: MapItem;
    /** Where it is, while it is dragged too. */
    box: Box;
    state: string;
    /** Only one selected: it can change its size. */
    sizable: boolean;
    /** Being written in. */
    editing: boolean;
    document: DocumentMetaDto | undefined;
    onPatch: Patch;
    onStopEditing: () => void;
    /** The content needs another height. */
    onHeight: (id: string, height: number) => void;
    onOpenDocument: (id: string) => void;
}

/** Kinds as tall as what is in them: only their width can be changed. */
const GROWS: ReadonlySet<MapItem["kind"]> = new Set(["text", "quote", "tasks", "palette", "document"]);

export const ItemView = memo(function ItemView(props: Props) {
    const { item, box, state, sizable, editing, onHeight, onStopEditing } = props;
    const root = useRef<HTMLDivElement>(null);
    const grows = GROWS.has(item.kind);

    useEffect(() => {
        const el = root.current;
        if (!el || !grows) return;
        const watch = new ResizeObserver(() => {
            const height = Math.ceil(el.offsetHeight);
            if (height && Math.abs(height - item.height) > 1) onHeight(item.id, height);
        });
        watch.observe(el);
        return () => watch.disconnect();
    }, [grows, item.id, item.height, onHeight]);

    return (
        <div
            ref={root}
            className={`rm-item ${state}${editing ? " editing" : ""}`}
            data-node={item.id}
            data-kind={item.kind}
            style={{ transform: `translate(${box.x}px, ${box.y}px)`, width: box.w, height: grows ? undefined : box.h }}
            onBlur={(e) => {
                if (editing && !e.currentTarget.contains(e.relatedTarget)) onStopEditing();
            }}
            onKeyDown={(e) => {
                if (!editing || e.key !== "Escape") return;
                e.stopPropagation();
                onStopEditing();
            }}
        >
            <Content {...props} />
            {!editing && item.kind !== "drawing" && <JoinDots />}
            {sizable &&
                !editing &&
                (grows ? ["w", "e"] : ["nw", "ne", "sw", "se"]).map((corner) => (
                    <span key={corner} className={`rm-size ${corner}`} data-size={corner} />
                ))}
        </div>
    );
});

function Content({ item, box, editing, document, onPatch, onOpenDocument }: Props): ReactNode {
    switch (item.kind) {
        case "note":
            return (
                <div className={`rm-note${isLight(item.color || "#ffffff") ? "" : " on-dark"}`} style={{ background: item.color || undefined }}>
                    <Writing
                        editing={editing}
                        value={item.text}
                        placeholder={t("Write a note…")}
                        onChange={(text) => onPatch(item.id, { text })}
                    />
                </div>
            );
        case "text":
            return (
                <div className="rm-text" style={{ color: item.color || undefined, fontSize: item.size || undefined }}>
                    <Writing editing={editing} value={item.text} placeholder={t("Text")} onChange={(text) => onPatch(item.id, { text })} />
                </div>
            );
        case "quote":
            return <Quote item={item} editing={editing} onPatch={onPatch} />;
        case "tasks":
            return <Tasks item={item} editing={editing} onPatch={onPatch} />;
        case "palette":
            return <Colors item={item} editing={editing} onPatch={onPatch} />;
        case "shape":
            return <Shape item={item} box={box} editing={editing} onPatch={onPatch} />;
        case "image":
            return <Picture id={item.image} />;
        case "drawing": {
            const d = strokePath(item.points, box.w, box.h);
            const style = { stroke: item.color || "var(--rm-ink)" };
            return (
                <svg className="rm-drawing">
                    <path className="reach" d={d} style={{ strokeWidth: item.size + 12 }} />
                    <path className="halo" d={d} style={{ strokeWidth: item.size + 6 }} />
                    <path d={d} style={{ ...style, strokeWidth: item.size }} />
                </svg>
            );
        }
        case "document":
            return <DocumentCard document={document} onOpen={onOpenDocument} />;
    }
}

interface WritingProps {
    editing: boolean;
    value: string;
    placeholder: string;
    onChange: (text: string) => void;
}

/** Text that becomes a field while it is written. */
function Writing({ editing, value, placeholder, onChange }: WritingProps) {
    if (!editing) {
        return <div className={`rm-writing rm-scroll${value ? "" : " empty"}`}>{value || placeholder}</div>;
    }
    return (
        <textarea
            className="rm-writing"
            autoFocus
            value={value}
            placeholder={placeholder}
            onFocus={(e) => e.currentTarget.setSelectionRange(value.length, value.length)}
            onChange={(e) => onChange(e.target.value)}
        />
    );
}

type Editable<K extends MapItem["kind"]> = { item: ItemOf<K>; editing: boolean; onPatch: Patch };

function Quote({ item, editing, onPatch }: Editable<"quote">) {
    const style = findQuoteStyle(item.design);
    return (
        <blockquote className={`quote quote-${style.id}`}>
            <span className="quote-mark" dangerouslySetInnerHTML={{ __html: artwork(style.mark) }} />
            <Writing editing={editing} value={item.text} placeholder={t("Write a quote…")} onChange={(text) => onPatch(item.id, { text })} />
            {editing ? (
                <input
                    className="rm-quote-author"
                    value={item.author}
                    placeholder={t("Who says it")}
                    onChange={(e) => onPatch(item.id, { author: e.target.value })}
                />
            ) : (
                item.author && <cite className="rm-quote-author">{item.author}</cite>
            )}
        </blockquote>
    );
}

function Tasks({ item, editing, onPatch }: Editable<"tasks">) {
    const { id, title, tasks } = item;
    const list = useRef<HTMLUListElement>(null);
    /** The task to write in once it is there. */
    const [next, setNext] = useState<number | null>(null);
    const set = (all: MapTask[]) => onPatch(id, { tasks: all });
    const patch = (i: number, change: Partial<MapTask>) => set(tasks.map((x, j) => (j === i ? { ...x, ...change } : x)));

    useEffect(() => {
        if (next === null) return;
        list.current?.querySelectorAll<HTMLInputElement>("input")[next]?.focus();
        setNext(null);
    }, [next]);

    const onKey = (e: React.KeyboardEvent, i: number) => {
        if (e.key === "Enter") {
            e.preventDefault();
            set([...tasks.slice(0, i + 1), { text: "", done: false }, ...tasks.slice(i + 1)]);
            setNext(i + 1);
        } else if (e.key === "Backspace" && !tasks[i].text && tasks.length > 1) {
            e.preventDefault();
            set(tasks.filter((_, j) => j !== i));
            setNext(Math.max(0, i - 1));
        }
    };

    return (
        <div className="rm-paper rm-tasks">
            {editing ? (
                <input className="rm-item-title" value={title} placeholder={t("Title")} onChange={(e) => onPatch(id, { title: e.target.value })} />
            ) : (
                title && <div className="rm-item-title">{title}</div>
            )}
            <ul ref={list}>
                {tasks.map((task, i) => (
                    <li key={i} className={task.done ? "done" : undefined}>
                        <button
                            type="button"
                            role="checkbox"
                            aria-checked={task.done}
                            aria-label={task.text || t("Task")}
                            onClick={() => patch(i, { done: !task.done })}
                        >
                            {task.done && <IconCheck size={11} />}
                        </button>
                        {editing ? (
                            <input
                                autoFocus={i === tasks.length - 1}
                                value={task.text}
                                placeholder={t("Task")}
                                onChange={(e) => patch(i, { text: e.target.value })}
                                onKeyDown={(e) => onKey(e, i)}
                            />
                        ) : (
                            <span className={task.text ? undefined : "empty"}>{task.text || t("Task")}</span>
                        )}
                    </li>
                ))}
            </ul>
            {editing && (
                <button
                    type="button"
                    className="rm-item-add"
                    onClick={() => {
                        set([...tasks, { text: "", done: false }]);
                        setNext(tasks.length);
                    }}
                >
                    <IconPlus size={12} /> {t("Add task")}
                </button>
            )}
        </div>
    );
}

function Colors({ item, editing, onPatch }: Editable<"palette">) {
    const { id, title, colors } = item;
    return (
        <div className="rm-paper rm-colors">
            {editing ? (
                <input
                    className="rm-item-title"
                    autoFocus
                    value={title}
                    placeholder={t("Title")}
                    onChange={(e) => onPatch(id, { title: e.target.value })}
                />
            ) : (
                title && <div className="rm-item-title">{title}</div>
            )}
            <div className="rm-swatches">
                {colors.map((color, i) =>
                    editing ? (
                        <label key={i} style={{ "--swatch": color } as CSSProperties}>
                            <input
                                type="color"
                                value={color}
                                aria-label={color}
                                onChange={(e) => onPatch(id, { colors: colors.map((c, j) => (j === i ? e.target.value : c)) })}
                            />
                            {colors.length > 1 && (
                                <button
                                    type="button"
                                    title={t("Remove")}
                                    aria-label={t("Remove")}
                                    onClick={() => onPatch(id, { colors: colors.filter((_, j) => j !== i) })}
                                >
                                    <IconClose size={9} />
                                </button>
                            )}
                            <code>{color.toUpperCase()}</code>
                        </label>
                    ) : (
                        <span key={i} style={{ "--swatch": color } as CSSProperties}>
                            <code>{color.toUpperCase()}</code>
                        </span>
                    ),
                )}
                {editing && colors.length < 10 && (
                    <button
                        type="button"
                        className="rm-swatch-add"
                        title={t("Add a colour")}
                        aria-label={t("Add a colour")}
                        onClick={() => onPatch(id, { colors: [...colors, colors[colors.length - 1] ?? "#888888"] })}
                    >
                        <IconPlus size={12} />
                    </button>
                )}
            </div>
        </div>
    );
}

function Shape({ item, box, editing, onPatch }: Editable<"shape"> & { box: Box }) {
    const { shape, color, filled, text } = item;
    const outline = { stroke: color || "var(--rm-ink)", fill: filled ? color || "var(--rm-ink)" : "none" };
    const inner = { x: 1.5, y: 1.5, width: Math.max(1, box.w - 3), height: Math.max(1, box.h - 3) };
    const draw = (className?: string) => {
        const props = { className, style: className ? undefined : outline };
        if (shape === "ellipse") {
            return <ellipse {...props} cx={box.w / 2} cy={box.h / 2} rx={inner.width / 2} ry={inner.height / 2} />;
        }
        const path = SHAPE_PATHS[shape];
        if (path) return <path {...props} d={path} transform={`scale(${box.w / 100} ${box.h / 100})`} vectorEffect="non-scaling-stroke" />;
        return <rect {...props} {...inner} rx={shape === "rounded" ? Math.min(26, box.w / 4, box.h / 4) : 1} />;
    };
    return (
        <div className={`rm-shape${filled ? " filled" : ""}`}>
            <svg>
                {draw("reach")}
                {draw()}
            </svg>
            {(text || editing) && (
                <div className="rm-shape-text" style={{ color: filled ? undefined : color || undefined }}>
                    <Writing editing={editing} value={text} placeholder={t("Text")} onChange={(value) => onPatch(item.id, { text: value })} />
                </div>
            )}
        </div>
    );
}

function Picture({ id }: { id: string }) {
    const [url, setUrl] = useState(() => loadedTextImage(id));
    useEffect(() => {
        let cancelled = false;
        loadTextImage(id)
            .then((data) => !cancelled && setUrl(data))
            .catch(() => undefined);
        return () => {
            cancelled = true;
        };
    }, [id]);
    return <div className="rm-picture">{url && <img src={url} alt="" draggable={false} />}</div>;
}

function DocumentCard({ document: d, onOpen }: { document: DocumentMetaDto | undefined; onOpen: (id: string) => void }) {
    if (!d) return <div className="rm-paper rm-document gone">{t("(deleted document)")}</div>;
    return (
        <div className="rm-paper rm-document">
            <div className="rm-document-head">
                {d.icon ? <DocIcon id={d.icon} size={14} /> : isFolderKind(d.kind) ? <IconFolder size={14} /> : <IconDocument size={14} />}
                <span>{displayTitle(d)}</span>
                <button type="button" title={t("Open")} aria-label={t("Open")} onClick={() => onOpen(d.id)}>
                    <IconOpen size={12} />
                </button>
            </div>
            {d.synopsis && <p>{d.synopsis}</p>}
            {!isFolderKind(d.kind) && <small>{tn(d.word_count, "{n} word", "{n} words")}</small>}
        </div>
    );
}
