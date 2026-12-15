/// The project tree: folders, documents and sub-documents, indented by depth.
/// Click selects, the chevron expands, double-click renames, right-click opens
/// the item menu, and rows can be dragged to reorder or nest.

import { useEffect, useRef } from "react";
import type { DocumentMetaDto } from "../../../shared/ipc";
import { t } from "../../../shared/i18n";
import { IconChevronDown, IconChevronRight, IconDocument, IconFolder, IconFolderOpen, IconTrash } from "../../../shared/ui/Icons";
import { LabelDot, StatusBadge } from "../../Organization/OrgBadges";
import { DocIcon, isKnownIcon } from "../DocIcons";
import { displayTitle, isFolderKind, isRootKind, type TreeNode } from "../binderTree";
import type { useTreeDrag } from "../hooks/useTreeDrag";
import { InlineRename } from "./InlineRename";

interface Props {
    tree: TreeNode[];
    selectedId: string | null;
    expanded: Set<string>;
    renamingId: string | null;
    drag: ReturnType<typeof useTreeDrag>;
    onSelect: (id: string, kind: string) => void;
    onToggle: (id: string) => void;
    onOpenMenu: (meta: DocumentMetaDto, x: number, y: number) => void;
    onStartRename: (id: string) => void;
    onRename: (id: string, title: string) => void;
    onCancelRename: () => void;
}

export function BinderTree(props: Props) {
    const root = useRef<HTMLDivElement>(null);
    // A document can also be opened from elsewhere: a map, a link, the book.
    useEffect(() => {
        root.current?.querySelector(".binder-row.selected")?.scrollIntoView({ block: "nearest" });
    }, [props.selectedId]);
    return <div ref={root} className="binder-tree">{props.tree.map((n) => renderNode(props, n, 0))}</div>;
}

function renderNode(p: Props, node: TreeNode, depth: number): React.ReactNode {
    const m = node.meta;
    const isFolder = isFolderKind(m.kind);
    const hasChildren = node.children.length > 0;
    const expandable = isFolder || hasChildren;
    const isOpen = p.expanded.has(m.id);
    const isSelected = p.selectedId === m.id;
    const isRoot = isRootKind(m.kind);
    const isTrash = m.kind === "trash_root";
    const isRenaming = p.renamingId === m.id;
    const hint = p.drag.dropHint?.id === m.id ? ` drop-${p.drag.dropHint.zone}` : "";

    return (
        <div key={m.id}>
            <div
                className={`binder-row${isRoot ? " root" : ""}${isSelected ? " selected" : ""}${m.in_trash ? " in-trash" : ""}${hint}`}
                style={{ paddingLeft: 4 + depth * 16 }}
                draggable={!isRoot}
                onDragStart={(e) => p.drag.start(e, m.id)}
                onDragEnd={p.drag.end}
                onDragOver={(e) => p.drag.over(e, m.id, !isRoot)}
                onDragLeave={(e) => p.drag.leave(e, m.id)}
                onDrop={(e) => p.drag.drop(e, m.id, !isRoot)}
                onClick={() => {
                    if (isFolder) p.onToggle(m.id);
                    p.onSelect(m.id, m.kind);
                }}
                onDoubleClick={(e) => {
                    if (!isRoot) {
                        e.stopPropagation();
                        p.onStartRename(m.id);
                    }
                }}
                onContextMenu={(e) => {
                    e.preventDefault();
                    p.onOpenMenu(m, e.clientX, e.clientY);
                }}
            >
                {expandable ? (
                    <span
                        className="binder-chevron-hit"
                        onClick={(e) => {
                            // Documents only toggle from the chevron.
                            if (!isFolder) {
                                e.stopPropagation();
                                p.onToggle(m.id);
                            }
                        }}
                    >
                        {isOpen ? (
                            <IconChevronDown size={14} className="binder-chevron" />
                        ) : (
                            <IconChevronRight size={14} className="binder-chevron" />
                        )}
                    </span>
                ) : (
                    <span className="binder-chevron-spacer" />
                )}
                {isFolder ? (
                    isKnownIcon(m.icon) ? (
                        <DocIcon id={m.icon} size={15} className="binder-icon" />
                    ) : isTrash ? (
                        <IconTrash size={15} className="binder-icon" />
                    ) : isOpen ? (
                        <IconFolderOpen size={15} className="binder-icon" />
                    ) : (
                        <IconFolder size={15} className="binder-icon" />
                    )
                ) : isKnownIcon(m.icon) ? (
                    <DocIcon id={m.icon} size={15} className="binder-icon" />
                ) : (
                    <IconDocument size={15} className="binder-icon" />
                )}
                {isRenaming ? (
                    <InlineRename
                        initial={m.title}
                        onCommit={(title) => p.onRename(m.id, title)}
                        onCancel={p.onCancelRename}
                    />
                ) : (
                    <span className="binder-title">{displayTitle(m)}</span>
                )}
                {!isRoot && <LabelDot name={m.labels[0]} />}
                {!isRoot && !m.in_trash && <StatusBadge name={m.status} compact />}
                {m.word_count > 0 && <span className="binder-words">{t("{n}w", { n: m.word_count })}</span>}
            </div>
            {expandable && isOpen && node.children.map((c) => renderNode(p, c, depth + 1))}
        </div>
    );
}
