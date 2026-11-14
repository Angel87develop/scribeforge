/// One index card: the document's icon, its card title, its synopsis (or, when
/// it has none, the beginning of its text in muted type), and its status.

import type { CSSProperties, DragEvent, HTMLAttributes, PointerEvent } from "react";
import type { DocumentMetaDto } from "../../../shared/ipc";
import { t, tn } from "../../../shared/i18n";
import { IconDocument, IconFolder, IconOpen } from "../../../shared/ui/Icons";
import { DocIcon, isKnownIcon } from "../../binder/DocIcons";
import { StatusBadge } from "../../organization/OrgBadges";
import { isFolderKind } from "../lib/cardLayout";
import { useCardFields } from "../hooks/useCardFields";

interface Props {
    meta: DocumentMetaDto;
    excerpt: string;
    selected: boolean;
    labelColor: string | null;
    tint: boolean;
    extraClass: string;
    style?: CSSProperties;
    onHeadPointerDown: (e: PointerEvent) => void;
    gripProps?: HTMLAttributes<HTMLSpanElement> & { draggable?: boolean; onDragStart?: (e: DragEvent) => void };
    cardDropProps?: HTMLAttributes<HTMLDivElement>;
    onSelect: () => void;
    onOpen: () => void;
    onRefresh: () => void;
    onError: (msg: string) => void;
}

export function IndexCard({
    meta,
    excerpt,
    selected,
    labelColor,
    tint,
    extraClass,
    style,
    onHeadPointerDown,
    gripProps,
    cardDropProps,
    onSelect,
    onOpen,
    onRefresh,
    onError,
}: Props) {
    const folder = isFolderKind(meta.kind);
    const cardTitle = meta.card_title || meta.title;
    const fields = useCardFields(meta, cardTitle, onRefresh, onError);

    // No synopsis yet: the body shows the document's text as a starting point.
    const showingExcerpt = !fields.body && !folder;
    const bodyValue = showingExcerpt ? excerpt : fields.body;

    const accent = labelColor
        ? ({ "--card-accent": labelColor, ...(tint ? { "--card-tint": `${labelColor}22` } : {}) } as CSSProperties)
        : {};

    return (
        <div
            className={`cork-card${selected ? " selected" : ""}${folder ? " folder" : ""}${labelColor ? " labelled" : ""}${tint && labelColor ? " tinted" : ""}${extraClass}`}
            style={{ ...accent, ...style }}
            onMouseDown={onSelect}
            {...cardDropProps}
        >
            <div
                className="cork-card-head"
                onDoubleClick={onOpen}
                onPointerDown={onHeadPointerDown}
                title={meta.labels[0] ? t("Label: {name} · double-click to open", { name: meta.labels[0] }) : t("Double-click to open")}
            >
                <span className={`cork-card-icon${gripProps ? " grip" : ""}`} {...gripProps}>
                    {isKnownIcon(meta.icon) ? <DocIcon id={meta.icon} size={15} /> : folder ? <IconFolder size={14} /> : <IconDocument size={14} />}
                </span>
                <input
                    className="cork-card-title"
                    value={fields.title}
                    spellCheck={false}
                    onFocus={fields.focusTitle}
                    onChange={(e) => fields.setTitle(e.target.value)}
                    onBlur={fields.commitTitle}
                    onKeyDown={(e) => {
                        if (e.key === "Enter") {
                            e.preventDefault();
                            (e.target as HTMLInputElement).blur();
                        } else if (e.key === "Escape") {
                            e.preventDefault();
                            fields.cancelTitle();
                            (e.target as HTMLInputElement).blur();
                        }
                    }}
                    onDoubleClick={(e) => e.stopPropagation()}
                />
                <button type="button" className="cork-card-open" title={folder ? t("Open folder") : t("Open document")} onClick={onOpen}>
                    <IconOpen size={13} />
                </button>
            </div>
            <textarea
                className={`cork-card-body${showingExcerpt ? " excerpt" : ""}`}
                value={bodyValue}
                placeholder={folder ? t("Folder synopsis…") : t("Write a synopsis…")}
                onFocus={fields.focusBody}
                onChange={(e) => fields.changeBody(e.target.value)}
                onBlur={fields.blurBody}
            />
            <div className="cork-card-foot">
                {meta.status && <StatusBadge name={meta.status} />}
                {!folder && meta.word_count > 0 && <span>{tn(meta.word_count, "{n} word", "{n} words")}</span>}
            </div>
        </div>
    );
}
