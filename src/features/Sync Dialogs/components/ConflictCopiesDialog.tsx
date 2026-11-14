/// Offers the conflict copies a cloud app made of this project, so each can
/// be reviewed and combined.

import type { ConflictCopy } from "../../../shared/ipc";
import { t } from "../../../shared/i18n";
import { IconFolder } from "../../../shared/ui/Icons";
import { dateTime } from "../lib/syncFormat";
import { useEscape } from "../hooks/useEscape";

export function ConflictCopiesDialog({
    copies,
    onReview,
    onIgnore,
}: {
    copies: ConflictCopy[];
    onReview: (copy: ConflictCopy) => void;
    onIgnore: () => void;
}) {
    useEscape(onIgnore);
    return (
        <div className="overlay-root" onMouseDown={onIgnore}>
            <div className="dialog sync-dialog" onMouseDown={(e) => e.stopPropagation()}>
                <div className="dialog-header">
                    <IconFolder size={18} />
                    <span className="dialog-title">
                        {copies.length === 1
                            ? t("Another copy of this project was found")
                            : t("Other copies of this project were found")}
                    </span>
                </div>
                <div className="dialog-body">
                    <p className="sync-muted">
                        {t("Cloud apps make these copies when two computers changed the project at the same time.")}
                    </p>
                    <div className="sync-items">
                        {copies.map((c) => (
                            <div key={c.path} className="sync-item-row">
                                <span className="sync-item-title" title={c.path}>
                                    {c.file_name}
                                </span>
                                <span className="sync-item-where">{dateTime(c.modified_at)}</span>
                                <button onClick={() => onReview(c)}>{t("Review and combine")}</button>
                            </div>
                        ))}
                    </div>
                </div>
                <div className="dialog-footer">
                    <button onClick={onIgnore}>{t("Ignore")}</button>
                </div>
            </div>
        </div>
    );
}
