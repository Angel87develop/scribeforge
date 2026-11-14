/// Right-click menu for an image: full view, fit, download, copy, delete.

import { t } from "../../../shared/i18n";
import { IconChevronDown, IconDownload, IconExpand, IconImage, IconTrash } from "../../../shared/ui/Icons";

interface Props {
    x: number;
    y: number;
    onDelete: () => void;
    onFit: () => void;
    onFullView: () => void;
    onDownload: () => void;
    onCopy: () => void;
}

export function ImageContextMenu({ x, y, onDelete, onFit, onFullView, onDownload, onCopy }: Props) {
    const left = Math.min(x, window.innerWidth - 220);
    const top = Math.min(y, window.innerHeight - 180);
    return (
        <div className="img-ctx-menu" style={{ left, top }}>
            <button className="img-ctx-item" onClick={onFullView}>
                <IconExpand size={14} /> {t("Full view")}
            </button>
            <button className="img-ctx-item" onClick={onFit}>
                <IconImage size={14} /> {t("Fit to panel width")}
            </button>
            <button className="img-ctx-item" onClick={onDownload}>
                <IconDownload size={14} /> {t("Download…")}
            </button>
            <button className="img-ctx-item" onClick={onCopy}>
                <IconChevronDown size={14} /> {t("Copy")}
            </button>
            <div className="img-ctx-sep" />
            <button className="img-ctx-item danger" onClick={onDelete}>
                <IconTrash size={14} /> {t("Delete")}
            </button>
        </div>
    );
}
