/// The binder's title bar with the New Document, New Folder and Refresh buttons.

import { t } from "../../../shared/i18n";
import { IconFolder, IconPlus, IconRefresh } from "../../../shared/ui/Icons";

interface Props {
    onNewDocument: () => void;
    onNewFolder: () => void;
    onRefresh: () => void;
}

export function BinderHeader({ onNewDocument, onNewFolder, onRefresh }: Props) {
    return (
        <div className="binder-header">
            <span className="binder-header-title">{t("Binder")}</span>
            <div className="binder-header-actions">
                <button className="subtle binder-header-btn" title={t("New Document")} onClick={onNewDocument}>
                    <IconPlus size={14} />
                </button>
                <button className="subtle binder-header-btn" title={t("New Folder")} onClick={onNewFolder}>
                    <IconFolder size={14} />
                </button>
                <button className="subtle binder-header-btn" title={t("Refresh")} onClick={onRefresh}>
                    <IconRefresh size={14} />
                </button>
            </div>
        </div>
    );
}
