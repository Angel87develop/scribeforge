/// The right-click menu for a binder item. What it offers depends on the kind
/// of item: documents, folders, the Trash and the roots each get their own
/// commands. Roots cannot be renamed, deleted or moved.

import type { Collection, DocumentMetaDto, MapAbout } from "../../../shared/ipc";
import { t } from "../../../shared/i18n";
import { IconDocument, IconFolder, IconPlaceMap, IconRelations, IconTrash } from "../../../shared/ui/Icons";
import type { SheetKind } from "../../Sheets/sheetTemplates";
import { DocIcon, groupIconId, ICON_GROUPS, ICON_SINGLES } from "../DocIcons";
import { isFolderKind, isRootKind } from "../binderTree";
import { Flyout, MenuItem, MenuSep } from "./MenuPrimitives";

export interface ContextMenuProps {
    x: number;
    y: number;
    target: DocumentMetaDto;
    onClose: () => void;
    onRename: (id: string) => void;
    onDuplicate: (id: string) => void;
    onTrash: (id: string) => void;
    onRestore: (id: string) => void;
    onPurge: (id: string) => void;
    onEmptyTrash: () => void;
    onSetIcon: (id: string, icon: string) => void;
    onCreate: (kind: "document" | "folder") => void;
    /** Manual collections the target can be added to. */
    collections: Collection[];
    /** The manual collection being shown, if any. */
    activeCollection: Collection | null;
    onAddToCollection: (collectionId: string) => void;
    onNewCollectionWith: () => void;
    onRemoveFromCollection: (collectionId: string) => void;
    onNewSheet: (kind: SheetKind) => void;
    onAddSheet: (kind: SheetKind) => void;
    onShowOnMap: (about: MapAbout) => void;
}

export function ContextMenu(props: ContextMenuProps) {
    const { x, y, target, onClose, activeCollection } = props;
    const isRoot = isRootKind(target.kind);
    const isTrashRoot = target.kind === "trash_root";
    const isFolder = isFolderKind(target.kind);
    const inTrash = target.in_trash;

    // Opened from a collection list: only "remove from collection" applies.
    if (activeCollection) {
        const top = Math.min(y, window.innerHeight - 40);
        const left = Math.min(x, window.innerWidth - 240);
        return (
            <>
                <div className="ctx-backdrop" onClick={onClose} onContextMenu={(e) => { e.preventDefault(); onClose(); }} />
                <div className="ctx-menu" style={{ top, left }} onClick={(e) => e.stopPropagation()}>
                    <MenuItem
                        label={t("Remove from “{name}”", { name: activeCollection.name })}
                        onClick={() => props.onRemoveFromCollection(activeCollection.id)}
                    />
                </div>
            </>
        );
    }

    const items: React.ReactNode[] = [];
    items.push(...newItems(props, isFolder, isTrashRoot, inTrash));
    items.push(...sheetItems(props, isFolder, inTrash, target));
    items.push(...collectionItems(props, isRoot, inTrash, target));
    items.push(...editItems(props, isRoot, inTrash, target));
    items.push(...iconItems(props, inTrash, isTrashRoot, target));
    items.push(...trashItems(props, inTrash, isTrashRoot));

    if (items.length === 0) {
        return null;
    }

    // Clamp position to viewport.
    const top = Math.min(y, window.innerHeight - (items.length * 28 + 12));
    const left = Math.min(x, window.innerWidth - 220);

    return (
        <>
            <div className="ctx-backdrop" onClick={onClose} onContextMenu={(e) => { e.preventDefault(); onClose(); }} />
            <div className="ctx-menu" style={{ top, left }} onClick={(e) => e.stopPropagation()}>
                {items}
            </div>
        </>
    );
}

function newItems(p: ContextMenuProps, isFolder: boolean, isTrashRoot: boolean, inTrash: boolean): React.ReactNode[] {
    if (!isFolder && !inTrash) {
        return [
            <MenuItem key="new-subdoc" label={t("New Subdocument")} icon={<IconDocument size={14} />} onClick={() => p.onCreate("document")} />,
            <MenuSep key="sep-sub" />,
        ];
    }
    if (isFolder && !inTrash && !isTrashRoot) {
        return [
            <MenuItem key="new-doc" label={t("New Document")} icon={<IconDocument size={14} />} onClick={() => p.onCreate("document")} />,
            <MenuItem key="new-folder" label={t("New Folder")} icon={<IconFolder size={14} />} onClick={() => p.onCreate("folder")} />,
            <MenuItem
                key="new-character"
                label={t("New Character Sheet")}
                icon={<DocIcon id="character:sheet" size={14} />}
                onClick={() => p.onNewSheet("character")}
            />,
            <MenuItem
                key="new-place"
                label={t("New Place Sheet")}
                icon={<DocIcon id="location:sheet" size={14} />}
                onClick={() => p.onNewSheet("place")}
            />,
            <MenuSep key="sep1" />,
        ];
    }
    return [];
}

function sheetItems(p: ContextMenuProps, isFolder: boolean, inTrash: boolean, target: DocumentMetaDto): React.ReactNode[] {
    if (inTrash) return [];
    if (target.sheet_kind === "character") {
        return [
            <MenuItem
                key="see-on-map"
                label={t("See on the relationship map")}
                icon={<IconRelations size={14} />}
                onClick={() => p.onShowOnMap("characters")}
            />,
        ];
    }
    if (target.sheet_kind === "place") {
        return [
            <MenuItem
                key="see-on-map"
                label={t("See on the place map")}
                icon={<IconPlaceMap size={14} />}
                onClick={() => p.onShowOnMap("places")}
            />,
        ];
    }
    if (isFolder || target.sheet_kind) return [];
    return [
        <Flyout key="add-sheet" label={t("Add Sheet")}>
            <MenuItem label={t("Character Sheet")} icon={<DocIcon id="character:sheet" size={14} />} onClick={() => p.onAddSheet("character")} />
            <MenuItem label={t("Place Sheet")} icon={<DocIcon id="location:sheet" size={14} />} onClick={() => p.onAddSheet("place")} />
        </Flyout>,
    ];
}

function collectionItems(p: ContextMenuProps, isRoot: boolean, inTrash: boolean, target: DocumentMetaDto): React.ReactNode[] {
    if (isRoot || inTrash) return [];
    return [
        <Flyout key="add-to-collection" label={t("Add to Collection")}>
            {p.collections.map((c) => (
                <MenuItem
                    key={c.id}
                    label={c.name}
                    icon={c.color ? <span className="label-dot" style={{ background: c.color }} /> : undefined}
                    checked={c.items.includes(target.id)}
                    onClick={() => p.onAddToCollection(c.id)}
                />
            ))}
            {p.collections.length > 0 && <MenuSep />}
            <MenuItem label={t("New Collection…")} onClick={p.onNewCollectionWith} />
        </Flyout>,
        <MenuSep key="sep-coll" />,
    ];
}

function editItems(p: ContextMenuProps, isRoot: boolean, inTrash: boolean, target: DocumentMetaDto): React.ReactNode[] {
    if (isRoot || inTrash) return [];
    return [
        <MenuItem key="rename" label={t("Rename")} onClick={() => p.onRename(target.id)} />,
        <MenuItem key="duplicate" label={t("Duplicate")} onClick={() => p.onDuplicate(target.id)} />,
        <MenuItem key="trash" label={t("Move to Trash")} icon={<IconTrash size={14} />} onClick={() => p.onTrash(target.id)} />,
    ];
}

function iconItems(p: ContextMenuProps, inTrash: boolean, isTrashRoot: boolean, target: DocumentMetaDto): React.ReactNode[] {
    if (inTrash || isTrashRoot) return [];
    return [
        <MenuSep key="sep-icon" />,
        <Flyout key="icon" label={t("Change Icon")}>
            <MenuItem label={t("Reset Icon to Default")} onClick={() => p.onSetIcon(target.id, "")} />
            <MenuSep />
            {ICON_GROUPS.map((g) => (
                <Flyout key={g.label} label={t(g.label)} icon={<DocIcon id={groupIconId(g)} size={16} />}>
                    {g.items.map((it) => (
                        <MenuItem
                            key={it.id}
                            label={t(it.label)}
                            icon={<DocIcon id={it.id} size={16} />}
                            checked={target.icon === it.id}
                            onClick={() => p.onSetIcon(target.id, it.id)}
                        />
                    ))}
                </Flyout>
            ))}
            <MenuSep />
            {[...ICON_SINGLES].sort((a, b) => t(a.label).localeCompare(t(b.label))).map((it) => (
                <MenuItem
                    key={it.id}
                    label={t(it.label)}
                    icon={<DocIcon id={it.id} size={16} />}
                    checked={target.icon === it.id}
                    onClick={() => p.onSetIcon(target.id, it.id)}
                />
            ))}
        </Flyout>,
    ];
}

function trashItems(p: ContextMenuProps, inTrash: boolean, isTrashRoot: boolean): React.ReactNode[] {
    const out: React.ReactNode[] = [];
    if (inTrash && !isTrashRoot) {
        out.push(
            <MenuItem key="restore" label={t("Restore")} onClick={() => p.onRestore(p.target.id)} />,
            <MenuItem key="purge" label={t("Delete Permanently")} onClick={() => p.onPurge(p.target.id)} />,
        );
    }
    if (isTrashRoot) {
        out.push(<MenuItem key="empty" label={t("Empty Trash")} icon={<IconTrash size={14} />} onClick={p.onEmptyTrash} />);
    }
    return out;
}
