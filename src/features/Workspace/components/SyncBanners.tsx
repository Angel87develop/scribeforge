/// Banners shown above the workspace when the project is shared with another
/// computer: read-only mode, or a newer version waiting to be reloaded.

import { t } from "../../../shared/i18n";
import { deviceLabel } from "../../Sync Dialogs";

interface Props {
    readOnly: boolean;
    /** Name of the computer that has the project open, when known. */
    openElsewhere: string | null;
    /** The computer that saved a newer version, when one waits to be reloaded. */
    newVersionFrom: string | null;
    onTakeOver: () => void;
    onReload: (device: string) => void;
}

export function SyncBanners({ readOnly, openElsewhere, newVersionFrom, onTakeOver, onReload }: Props) {
    if (readOnly) {
        return (
            <div className="sync-banner">
                <strong>{t("Read-only")}</strong>
                <span>
                    {openElsewhere !== null
                        ? t("This project is open on {device}. Changes saved there appear here.", {
                              device: deviceLabel(openElsewhere),
                          })
                        : t("Opened read-only. Changes saved on the other computer appear here.")}
                </span>
                <span className="spacer" />
                <button onClick={onTakeOver}>{t("Edit anyway")}</button>
            </div>
        );
    }
    if (newVersionFrom !== null) {
        return (
            <div className="sync-banner">
                <span>{t("{device} saved a newer version of this project.", { device: deviceLabel(newVersionFrom) })}</span>
                <span className="spacer" />
                <button onClick={() => onReload(newVersionFrom)}>{t("Reload")}</button>
            </div>
        );
    }
    return null;
}
