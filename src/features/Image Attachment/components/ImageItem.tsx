/// One attached image: its name, the picture (drawn at `size`), a resize
/// handle when the panel is not fitting images, and its size lines.

import type { ImageAttachmentDto } from "../../../shared/ipc";
import { t } from "../../../shared/i18n";
import { IconClose } from "../../../shared/ui/Icons";
import type { Size } from "../lib/imageFiles";

interface Props {
    att: ImageAttachmentDto;
    natural: Size | null;
    size: Size;
    resizable: boolean;
    onLoaded: (natural: Size) => void;
    onDelete: () => void;
    onFullView: () => void;
    onContextMenu: (x: number, y: number) => void;
    onResize: (newWidth: number) => Promise<void>;
}

export function ImageItem({ att, natural, size, resizable, onLoaded, onDelete, onFullView, onContextMenu, onResize }: Props) {
    function startResize(e: React.MouseEvent) {
        e.preventDefault();
        e.stopPropagation();
        if (!natural) return;
        const startX = e.clientX;
        const startW = size.w;
        const onMove = (ev: MouseEvent) => {
            const dx = ev.clientX - startX;
            onResize(startW + dx);
        };
        const onUp = () => {
            document.removeEventListener("mousemove", onMove);
            document.removeEventListener("mouseup", onUp);
        };
        document.addEventListener("mousemove", onMove);
        document.addEventListener("mouseup", onUp);
    }

    return (
        <div
            className="img-att-item"
            onContextMenu={(e) => {
                e.preventDefault();
                onContextMenu(e.clientX, e.clientY);
            }}
        >
            <div className="img-att-item-header">
                <span className="img-att-item-name" title={att.filename}>
                    {att.filename}
                </span>
                <button className="img-att-item-del" title={t("Delete image")} onClick={onDelete}>
                    <IconClose size={13} />
                </button>
            </div>
            <div className="img-att-item-img-wrap" style={{ width: size.w, height: size.h }}>
                <img
                    src={att.data_url}
                    alt={att.filename}
                    className="img-att-item-img"
                    onLoad={(e) => {
                        const img = e.currentTarget;
                        onLoaded({ w: img.naturalWidth, h: img.naturalHeight });
                    }}
                    onDoubleClick={onFullView}
                    draggable={false}
                />
                {resizable && <div className="img-att-resize-handle" onMouseDown={startResize} title={t("Drag to resize")} />}
            </div>
            <div className="img-att-item-meta">
                {size.w}×{size.h}
                {natural && <span className="dim"> · {t("{w}×{h} original", { w: natural.w, h: natural.h })}</span>}
            </div>
        </div>
    );
}
