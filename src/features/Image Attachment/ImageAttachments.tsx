/// Image attachments shown in the Inspector's Notes tab.
///
/// Features:
/// - Click the image icon (top-right) to open a native file picker.
/// - Drag-and-drop image files directly onto the drop zone.
/// - Each attached image renders below the notes textarea. With "Fit" on
///   (the default) images fill the panel width, never taller than the visible
///   panel, and follow the panel as it is resized. With "Fit" off each image
///   keeps the size it was given, shrunk only when the panel is narrower.
/// - With "Fit" off, drag the bottom-right handle to resize (aspect ratio
///   preserved).
/// - Right-click any image for a context menu: Delete, Fit to panel width,
///   Full view, Download, Copy.
/// - All attachments persist inside the `.scri` project file.
///
/// This folder holds everything the feature needs:
/// - `hooks/`: the data and actions (useImageAttachments) and the panel size.
/// - `components/`: one image, its context menu, and the full-view overlay.
/// - `lib/`: pure helpers (which files are images, the size an image is drawn at).

import { useEffect, useRef, useState } from "react";
import type { ImageAttachmentDto } from "../../shared/ipc";
import { IconExpand, IconImage } from "../../shared/ui/Icons";
import { t } from "../../shared/i18n";
import "./image-attachments.css";
import { useImageAttachments } from "./hooks/useImageAttachments";
import { useListRoom } from "./hooks/useListRoom";
import { shownSize, type Size } from "./lib/imageFiles";
import { ImageItem } from "./components/ImageItem";
import { ImageContextMenu } from "./components/ImageContextMenu";
import { FullViewModal } from "./components/FullViewModal";

interface Props {
    documentId: string;
    onError: (msg: string) => void;
    /** The images have the Notes tab to themselves (notes text folded away). */
    expanded?: boolean;
}

export function ImageAttachments({ documentId, onError, expanded = false }: Props) {
    const images = useImageAttachments(documentId, onError);
    const listRef = useRef<HTMLDivElement>(null);
    const room: Size = useListRoom(listRef);
    const [dragOver, setDragOver] = useState(false);
    const [fullView, setFullView] = useState<ImageAttachmentDto | null>(null);
    const [menu, setMenu] = useState<{ x: number; y: number; att: ImageAttachmentDto } | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);

    // Prevent the browser's default behaviour of navigating to a dropped file
    // anywhere in the window while this component is mounted.
    useEffect(() => {
        const stop = (e: DragEvent) => {
            e.preventDefault();
        };
        window.addEventListener("dragover", stop);
        window.addEventListener("drop", stop);
        return () => {
            window.removeEventListener("dragover", stop);
            window.removeEventListener("drop", stop);
        };
    }, []);

    // Close context menu on any click.
    useEffect(() => {
        if (!menu) return;
        const close = () => setMenu(null);
        window.addEventListener("click", close);
        return () => window.removeEventListener("click", close);
    }, [menu]);

    function onFileInputChange(e: React.ChangeEvent<HTMLInputElement>) {
        images.handleFiles(e.target.files);
        // Reset so the same file can be picked again.
        e.target.value = "";
    }

    function onDrop(e: React.DragEvent) {
        e.preventDefault();
        e.stopPropagation();
        setDragOver(false);
        images.handleFiles(e.dataTransfer.files);
    }

    function onDragOver(e: React.DragEvent) {
        e.preventDefault();
        e.stopPropagation();
        e.dataTransfer.dropEffect = "copy";
        setDragOver(true);
    }

    function onDragLeave(e: React.DragEvent) {
        e.preventDefault();
        e.stopPropagation();
        // Moving over a child element also fires dragleave; only a real exit counts.
        if (e.relatedTarget instanceof Node && e.currentTarget.contains(e.relatedTarget)) return;
        setDragOver(false);
    }

    const { attachments, busy, fit, naturals } = images;

    return (
        <div
            className={`img-att-root${dragOver ? " drag-over" : ""}${expanded ? " expanded" : ""}`}
            onDrop={onDrop}
            onDragOver={onDragOver}
            onDragLeave={onDragLeave}
        >
            <div className="img-att-header">
                <span className="img-att-label">{t("Images")}</span>
                <button
                    className={`img-att-fit-btn${fit ? " active" : ""}`}
                    aria-pressed={fit}
                    title={fit ? t("Images fit the panel. Click to give each image its own size.") : t("Fit images to the panel")}
                    onClick={images.toggleFit}
                >
                    <IconExpand size={13} /> {t("Fit")}
                </button>
                <button
                    className="img-att-add-btn"
                    title={t("Add image from file")}
                    onClick={() => fileInputRef.current?.click()}
                    disabled={busy}
                >
                    <IconImage size={16} />
                </button>
                <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/gif,image/webp,image/bmp,image/svg+xml"
                    multiple
                    style={{ display: "none" }}
                    onChange={onFileInputChange}
                />
            </div>
            {dragOver && (
                <div className="img-att-drop-zone">
                    <IconImage size={28} />
                    <span>{t("Drop images here")}</span>
                </div>
            )}
            {attachments.length === 0 && !dragOver && (
                <div className="img-att-empty">{t("No images. Click the icon above or drag an image file here.")}</div>
            )}
            <div className="img-att-list" ref={listRef}>
                {attachments.map((att) => (
                    <ImageItem
                        key={att.id}
                        att={att}
                        natural={naturals[att.id] ?? null}
                        size={shownSize(att, naturals[att.id], room, fit)}
                        resizable={!fit}
                        onLoaded={(n) => images.recordNatural(att.id, n)}
                        onDelete={() => images.handleDelete(att)}
                        onFullView={() => setFullView(att)}
                        onContextMenu={(x, y) => setMenu({ x, y, att })}
                        onResize={images.resizer(att)}
                    />
                ))}
            </div>
            {busy && <div className="img-att-busy">{t("Processing…")}</div>}
            {fullView && (
                <FullViewModal
                    att={fullView}
                    onClose={() => setFullView(null)}
                    onDownload={() => images.handleDownload(fullView)}
                />
            )}
            {menu && (
                <ImageContextMenu
                    x={menu.x}
                    y={menu.y}
                    onDelete={() => {
                        images.handleDelete(menu.att);
                        setMenu(null);
                    }}
                    onFit={() => {
                        images.handleFit(menu.att, room);
                        setMenu(null);
                    }}
                    onFullView={() => {
                        setFullView(menu.att);
                        setMenu(null);
                    }}
                    onDownload={() => {
                        images.handleDownload(menu.att);
                        setMenu(null);
                    }}
                    onCopy={() => {
                        images.handleCopy(menu.att);
                        setMenu(null);
                    }}
                />
            )}
        </div>
    );
}
