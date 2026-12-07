/// Menus for the collection tabs: the "+" menu (new collection or saved
/// search) and the tab menu (edit, move, delete).

import { t } from "../../../shared/i18n";
import { IconSearch, IconTrash } from "../../../shared/ui/Icons";
import { MenuItem, MenuSep } from "./MenuPrimitives";

interface NewMenuProps {
    x: number;
    y: number;
    onClose: () => void;
    onNewCollection: () => void;
    onNewSavedSearch: () => void;
}

export function NewCollectionMenu({ x, y, onClose, onNewCollection, onNewSavedSearch }: NewMenuProps) {
    return (
        <>
            <div className="ctx-backdrop" onClick={onClose} />
            <div className="ctx-menu" style={{ left: x, top: y }}>
                <MenuItem label={t("New Collection…")} onClick={onNewCollection} />
                <MenuItem label={t("New Saved Search…")} icon={<IconSearch size={13} />} onClick={onNewSavedSearch} />
            </div>
        </>
    );
}

interface TabMenuProps {
    x: number;
    y: number;
    /** Index of the collection in the tab row. */
    index: number;
    onClose: () => void;
    onEdit: () => void;
    onMoveTo: (index: number) => void;
    onDelete: () => void;
}

export function CollectionTabMenu({ x, y, index, onClose, onEdit, onMoveTo, onDelete }: TabMenuProps) {
    return (
        <>
            <div className="ctx-backdrop" onClick={onClose} />
            <div className="ctx-menu" style={{ left: x, top: y }}>
                <MenuItem label={t("Edit…")} onClick={onEdit} />
                <MenuItem label={t("Move Left")} onClick={() => onMoveTo(Math.max(0, index - 1))} />
                <MenuItem label={t("Move Right")} onClick={() => onMoveTo(index + 1)} />
                <MenuSep />
                <MenuItem label={t("Delete Collection")} icon={<IconTrash size={13} />} onClick={onDelete} />
            </div>
        </>
    );
}
