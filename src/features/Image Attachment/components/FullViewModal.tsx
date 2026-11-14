/// The image at full size in an overlay. Escape or a click outside closes it.

import { useEffect } from "react";
import type { ImageAttachmentDto } from "../../../shared/ipc";
import { t } from "../../../shared/i18n";
import { IconClose, IconDownload } from "../../../shared/ui/Icons";

interface Props {
    att: ImageAttachmentDto;
    onClose: () => void;
    onDownload: () => void;
}

export function FullViewModal({ att, onClose, onDownload }: Props) {
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.key === "Escape") {
                e.stopPropagation();
                onClose();
            }
        };
        window.addEventListener("keydown", onKey, true);
        return () => window.removeEventListener("keydown", onKey, true);
    }, [onClose]);

    return (
        <div className="img-fullview-overlay" onClick={onClose}>
            <div className="img-fullview-panel" onClick={(e) => e.stopPropagation()}>
                <div className="img-fullview-header">
                    <span className="img-fullview-title">{att.filename}</span>
                    <div className="img-fullview-actions">
                        <button className="img-fullview-btn" onClick={onDownload} title={t("Download")}>
                            <IconDownload size={16} />
                        </button>
                        <button className="img-fullview-btn" onClick={onClose} title={t("Close (Esc)")}>
                            <IconClose size={16} />
                        </button>
                    </div>
                </div>
                <div className="img-fullview-body">
                    <img src={att.data_url} alt={att.filename} />
                </div>
            </div>
        </div>
    );
}
