/// The bar above the board: Grid or Freeform, colour by label, Tidy Up and a
/// hint on how to move cards.

import { t } from "../../../shared/i18n";

export type BoardMode = "grid" | "free";

interface Props {
    mode: BoardMode;
    onMode: (m: BoardMode) => void;
    tint: boolean;
    onTint: (on: boolean) => void;
    onTidyUp: () => void;
}

export function CorkboardBar({ mode, onMode, tint, onTint, onTidyUp }: Props) {
    const free = mode === "free";
    return (
        <div className="cork-bar">
            <div className="view-switch" role="tablist" aria-label={t("Corkboard mode")}>
                <button
                    type="button"
                    role="tab"
                    aria-selected={!free}
                    className={!free ? "active" : ""}
                    onClick={() => onMode("grid")}
                    title={t("Cards in binder order; drag a card's icon to reorder")}
                >
                    {t("Grid")}
                </button>
                <button
                    type="button"
                    role="tab"
                    aria-selected={free}
                    className={free ? "active" : ""}
                    onClick={() => onMode("free")}
                    title={t("Place cards anywhere; the binder order does not change")}
                >
                    {t("Freeform")}
                </button>
            </div>
            <label className="prefs-check cork-tint">
                <input type="checkbox" checked={tint} onChange={(e) => onTint(e.target.checked)} />
                {t("Colour by label")}
            </label>
            {free && (
                <button type="button" className="split-tb-btn" onClick={onTidyUp} title={t("Put every card back on the grid")}>
                    {t("Tidy Up")}
                </button>
            )}
            <span className="cork-hint">{free ? t("Drag cards by their header.") : t("Drag a card by its icon to reorder.")}</span>
        </div>
    );
}
