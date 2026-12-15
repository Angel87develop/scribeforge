/// The right-click menu for a binder item. What it offers depends on the kind
/// of item: documents, folders, the Trash and the roots each get their own
/// commands. Roots cannot be renamed, deleted or moved.

import type { AnyMap, Collection, DocumentMetaDto } from "../../../shared/ipc";
import { t } from "../../../shared/i18n";
import { IconDocument, IconFamilyTree, IconFolder, IconPlaceMap, IconRelations, IconSheets, IconTrash, IconWorldMap } from "../../../shared/ui/Icons";
import { mapOf, type SheetKindInfo } from "../../Sheets/lib/kinds";
import { useSheets } from "../../Sheets/sheets";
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
    onNewSheet: (kind: SheetKindInfo) => void;
    onAddSheet: (kind: SheetKindInfo) => void;
    onShowOnMap: (about: AnyMap) => void;
}

export function ContextMenu(props: ContextMenuProps) {
    const { kinds } = useSheets();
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
    items.push(...newItems(props, kinds, isFolder, isTrashRoot, inTrash));
    items.push(...sheetItems(props, kinds, isFolder, inTrash, target));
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

function newItems(p: ContextMenuProps, kinds: SheetKindInfo[], isFolder: boolean, isTrashRoot: boolean, inTrash: boolean): React.ReactNode[] {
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
            <Flyout key="new-sheet" label={t("New Sheet")}>
                {sheetKinds(p, kinds, p.onNewSheet)}
            </Flyout>,
            <MenuSep key="sep1" />,
        ];
    }
    return [];
}

function sheetItems(p: ContextMenuProps, kinds: SheetKindInfo[], isFolder: boolean, inTrash: boolean, target: DocumentMetaDto): React.ReactNode[] {
    if (inTrash) return [];
    if (target.sheet_kind === "character") {
        return [
            <MenuItem
                key="see-on-map"
                label={t("See on the relationship map")}
                icon={<IconRelations size={14} />}
                onClick={() => p.onShowOnMap("characters")}
            />,
            <MenuItem
                key="see-in-tree"
                label={t("See in the family tree")}
                icon={<IconFamilyTree size={14} />}
                onClick={() => p.onShowOnMap("family")}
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
            <MenuItem
                key="see-in-world"
                label={t("See on the maps of the world")}
                icon={<IconWorldMap size={14} />}
                onClick={() => p.onShowOnMap("world")}
            />,
        ];
    }
    if (target.sheet_kind) {
        const kind = target.sheet_kind;
        return [
            <MenuItem key="see-on-map" label={t("See on its map")} icon={<IconRelations size={14} />} onClick={() => p.onShowOnMap(mapOf(kind))} />,
            <MenuItem key="see-in-sheets" label={t("See among the sheets")} icon={<IconSheets size={14} />} onClick={() => p.onShowOnMap("library")} />,
        ];
    }
    if (isFolder) return [];
    return [
        <Flyout key="add-sheet" label={t("Add Sheet")}>
            {sheetKinds(p, kinds, p.onAddSheet)}
        </Flyout>,
    ];
}

/** One item for each kind of sheet, and the way to make more. */
function sheetKinds(p: ContextMenuProps, kinds: SheetKindInfo[], onPick: (kind: SheetKindInfo) => void): React.ReactNode {
    return (
        <>
            {kinds.map((k) => (
                <MenuItem key={k.id} label={k.name} icon={<DocIcon id={k.docIcon} size={14} />} onClick={() => onPick(k)} />
            ))}
            <MenuSep />
            <MenuItem label={t("Other types…")} icon={<IconSheets size={14} />} onClick={() => p.onShowOnMap("library")} />
        </>
    );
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
