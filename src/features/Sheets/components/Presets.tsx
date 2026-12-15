/// Types ready to use, to start from one of them or from nothing.

import { useEffect } from "react";
import { t } from "../../../shared/i18n";
import { PRESETS, type Preset } from "../lib/presets";
import { Emblem } from "./Emblem";
import "../../../shared/styles/dialogs.css";

interface ListProps {
    onPick: (preset: Preset | null) => void;
}

/** Only their names, to have them at hand. */
export function PresetChips({ onPick }: ListProps) {
    return (
        <div className="sl-chips">
            {PRESETS.map((p) => (
                <button key={p.name} type="button" title={t(p.about)} style={{ "--type": p.color } as React.CSSProperties} onClick={() => onPick(p)}>
                    <Emblem id={p.icon} size={15} /> {t(p.plural)}
                </button>
            ))}
            <button type="button" title={t("With the fields that you want.")} onClick={() => onPick(null)}>
                <Emblem id="feather" size={15} /> {t("From nothing")}
            </button>
        </div>
    );
}

function PresetList({ onPick }: ListProps) {
    return (
        <div className="sl-presets">
            {PRESETS.map((p) => (
                <button key={p.name} type="button" style={{ "--type": p.color } as React.CSSProperties} onClick={() => onPick(p)}>
                    <i>
                        <Emblem id={p.icon} size={22} />
                    </i>
                    <b>{t(p.plural)}</b>
                    <small>{t(p.about)}</small>
                </button>
            ))}
            <button type="button" className="blank" onClick={() => onPick(null)}>
                <i>
                    <Emblem id="feather" size={22} />
                </i>
                <b>{t("From nothing")}</b>
                <small>{t("With the fields that you want.")}</small>
            </button>
        </div>
    );
}

export function Presets({ onPick, onClose }: ListProps & { onClose: () => void }) {
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.key === "Escape") onClose();
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [onClose]);
    return (
        <div className="overlay-root" onMouseDown={onClose}>
            <div className="dialog sl-presets-dialog" role="dialog" aria-label={t("New type of sheet")} onMouseDown={(e) => e.stopPropagation()}>
                <div className="dialog-header">
                    <span className="dialog-title">{t("New type of sheet")}</span>
                </div>
                <div className="dialog-body">
                    <p className="sl-hint">{t("Start from one of these. The name, the emblem and the fields can be changed, now and later.")}</p>
                    <PresetList onPick={onPick} />
                </div>
                <div className="dialog-footer">
                    <button type="button" onClick={onClose}>
                        {t("Cancel")}
                    </button>
                </div>
            </div>
        </div>
    );
}
