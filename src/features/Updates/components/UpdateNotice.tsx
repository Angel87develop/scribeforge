/// The word about a new version in the title bar: there only when there is
/// something to decide or to read, and quiet about everything else.

import { t } from "../../../shared/i18n";
import { useUpdates } from "../updates";
import "../updates.css";

export function UpdateNotice() {
    const { status, open } = useUpdates();
    if (!status) return null;
    const { tried, found, ready, on_exit } = status;
    let text = "";
    if (tried) text = tried.done ? t("What is new in {v}", { v: tried.release.version }) : t("Version {v} could not be installed", { v: tried.release.version });
    else if (found && ready && !on_exit) text = t("Version {v} is ready", { v: found.version });
    if (!text) return null;
    return (
        <button type="button" className="upd-notice" onClick={open}>
            {text}
        </button>
    );
}
