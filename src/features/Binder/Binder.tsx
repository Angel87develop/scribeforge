/// Binder: hierarchical project tree with full CRUD.
///
/// Features:
/// - Expand/collapse folders, click to select, double-click to rename inline.
/// - Documents can hold sub-documents ("New Subdocument"); any row with
///   children gets an expand chevron.
/// - Drag-and-drop: the top or bottom edge of a row reorders, the middle
///   drops the item inside the row, so a document dropped on another
///   document becomes its subdocument (with cycle rules).
/// - Right-click context menu adapted to the node kind (Document, Folder,
///   Trash, Root, etc.).
/// - "Change Icon" submenu: custom per-document icons (see DocIcons).
/// - Header with New Document / New Folder buttons (targeted at the current
///   selection, or Draft root if nothing is selected).
/// - Roots (Draft / Research / Trash) cannot be deleted, renamed, or moved.
/// - Each row shows its label colour and its status (see Labels and Status).
/// - A Characters tab beside the tree's: who is in the story and how often.
/// - Collection tabs after it: a manual collection lists the documents
///   added to it; a saved search lists whatever matches it now. Right-click
///   a tab to edit, move or delete it.
/// - Character and place sheets can be created from the context menu.
///
/// This file wires the parts together: `hooks/` hold the state and commands,
/// `components/` draw them.

import { useMemo, useState } from "react";
import { api, type Collection, type DocumentMetaDto, type MapAbout } from "../../shared/ipc";
import { t } from "../../shared/i18n";
import { CharactersPanel } from "../Characters/CharactersPanel";
import { CollectionDialog } from "../Organization/CollectionDialog";
import "./binder.css";
import "../Organization/organization.css";
import { buildTree } from "./binderTree";
import { CHARACTERS_TAB, useCollections } from "./hooks/useCollections";
import { useBinderCommands } from "./hooks/useBinderCommands";
import { useTreeDrag } from "./hooks/useTreeDrag";
import { BinderHeader } from "./components/BinderHeader";
import { CollectionTabs } from "./components/CollectionTabs";
import { CollectionTabMenu, NewCollectionMenu } from "./components/CollectionMenus";
import { CollectionList } from "./components/CollectionList";
import { BinderTree } from "./components/BinderTree";
import { ContextMenu } from "./components/ContextMenu";

interface Props {
    binder: DocumentMetaDto[];
    selectedId: string | null;
    expanded: Set<string>;
    onSelect: (id: string, kind: string) => void;
    onToggle: (id: string) => void;
    onRefresh: () => void;
    onError: (msg: string) => void;
    /** Opens a map, on one of its cards when there is one. */
    onOpenMap: (about: MapAbout, focus?: string) => void;
}

type ItemMenu = { x: number; y: number; target: DocumentMetaDto } | null;
type CollectionDialogState = { collection: Collection | null; kind: "manual" | "search"; items?: string[] } | null;

export function Binder({
    binder,
    selectedId,
    expanded,
    onSelect,
    onToggle,
    onRefresh,
    onError,
    onOpenMap,
}: Props) {
    const tree = useMemo(() => buildTree(binder), [binder]);
    const [menu, setMenu] = useState<ItemMenu>(null);
    const [renamingId, setRenamingId] = useState<string | null>(null);
    const [collectionDialog, setCollectionDialog] = useState<CollectionDialogState>(null);
    const [tabMenu, setTabMenu] = useState<{ x: number; y: number; collection: Collection } | null>(null);
    const [addMenu, setAddMenu] = useState<{ x: number; y: number } | null>(null);

    const closeMenu = () => setMenu(null);
    const cols = useCollections(binder, onError);
    const charactersOpen = cols.activeTab === CHARACTERS_TAB;
    const drag = useTreeDrag({ binder, expanded, onToggle, onRefresh, onError });
    const commands = useBinderCommands({
        binder,
        selectedId,
        expanded,
        onToggle,
        onRefresh,
        onSelect,
        onError,
        closeMenu,
        setRenamingId,
    });

    const manualCollections = cols.collections.filter((c) => c.kind === "manual");

    return (
        <div className="binder-root" onClick={closeMenu}>
            <BinderHeader
                onNewDocument={() => commands.handleCreate("document")}
                onNewFolder={() => commands.handleCreate("folder")}
                onRefresh={onRefresh}
            />
            <CollectionTabs
                collections={cols.collections}
                active={cols.active}
                charactersOpen={charactersOpen}
                onChoose={cols.chooseTab}
                onOpenMap={onOpenMap}
                onEdit={(c) => setCollectionDialog({ collection: c, kind: c.kind })}
                onContextMenu={(c, x, y) => setTabMenu({ x, y, collection: c })}
                onAdd={(x, y) => setAddMenu({ x, y })}
            />

            {charactersOpen ? (
                <CharactersPanel
                    binder={binder}
                    onOpenDocument={onSelect}
                    onShowOnMap={(id) => onOpenMap("characters", id)}
                    onRefresh={onRefresh}
                    onError={onError}
                />
            ) : cols.active ? (
                <CollectionList
                    collection={cols.active}
                    items={cols.items}
                    selectedId={selectedId}
                    onSelect={onSelect}
                    onOpenMenu={(target, x, y) => setMenu({ x, y, target })}
                />
            ) : (
                <BinderTree
                    tree={tree}
                    selectedId={selectedId}
                    expanded={expanded}
                    renamingId={renamingId}
                    drag={drag}
                    onSelect={onSelect}
                    onToggle={onToggle}
                    onOpenMenu={(target, x, y) => setMenu({ x, y, target })}
                    onStartRename={setRenamingId}
                    onRename={commands.handleRename}
                    onCancelRename={() => setRenamingId(null)}
                />
            )}

            {addMenu && (
                <NewCollectionMenu
                    x={addMenu.x}
                    y={addMenu.y}
                    onClose={() => setAddMenu(null)}
                    onNewCollection={() => {
                        setAddMenu(null);
                        setCollectionDialog({ collection: null, kind: "manual" });
                    }}
                    onNewSavedSearch={() => {
                        setAddMenu(null);
                        setCollectionDialog({ collection: null, kind: "search" });
                    }}
                />
            )}

            {tabMenu && (
                <CollectionTabMenu
                    x={tabMenu.x}
                    y={tabMenu.y}
                    index={cols.collections.findIndex((c) => c.id === tabMenu.collection.id)}
                    onClose={() => setTabMenu(null)}
                    onEdit={() => {
                        setCollectionDialog({ collection: tabMenu.collection, kind: tabMenu.collection.kind });
                        setTabMenu(null);
                    }}
                    onMoveTo={(index) => {
                        cols.collectionAction(api.moveCollection(tabMenu.collection.id, index));
                        setTabMenu(null);
                    }}
                    onDelete={() => {
                        const c = tabMenu.collection;
                        setTabMenu(null);
                        if (!confirm(t("Delete the collection “{name}”? The documents in it are not deleted.", { name: c.name }))) return;
                        if (cols.activeTab === c.id) cols.chooseTab(null);
                        cols.collectionAction(api.deleteCollection(c.id));
                    }}
                />
            )}

            {collectionDialog && (
                <CollectionDialog
                    collection={collectionDialog.collection}
                    kind={collectionDialog.kind}
                    initialItems={collectionDialog.items}
                    onSaved={(list, id) => {
                        cols.setCollections(list);
                        cols.chooseTab(id);
                    }}
                    onClose={() => setCollectionDialog(null)}
                    onError={onError}
                />
            )}

            {menu && (
                <ContextMenu
                    x={menu.x}
                    y={menu.y}
                    target={menu.target}
                    collections={manualCollections}
                    activeCollection={cols.active?.kind === "manual" ? cols.active : null}
                    onAddToCollection={(cid) => {
                        setMenu(null);
                        cols.collectionAction(api.addToCollection(cid, [menu.target.id]));
                    }}
                    onNewCollectionWith={() => {
                        const id = menu.target.id;
                        setMenu(null);
                        setCollectionDialog({ collection: null, kind: "manual", items: [id] });
                    }}
                    onRemoveFromCollection={(cid) => {
                        setMenu(null);
                        cols.collectionAction(api.removeFromCollection(cid, menu.target.id));
                    }}
                    onNewSheet={(kind) => commands.handleNewSheet(menu.target.id, kind)}
                    onAddSheet={(kind) => commands.handleAddSheet(menu.target, kind)}
                    onShowOnMap={(about) => {
                        setMenu(null);
                        onOpenMap(about, menu.target.id);
                    }}
                    onClose={closeMenu}
                    onRename={(id) => {
                        setRenamingId(id);
                        setMenu(null);
                    }}
                    onDuplicate={commands.handleDuplicate}
                    onTrash={commands.handleTrash}
                    onRestore={commands.handleRestore}
                    onPurge={commands.handlePurge}
                    onEmptyTrash={commands.handleEmptyTrash}
                    onSetIcon={commands.handleSetIcon}
                    onCreate={(kind) => commands.handleCreateUnder(menu.target.id, kind)}
                />
            )}
        </div>
    );
}
