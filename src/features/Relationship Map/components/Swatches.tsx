/// A row of colours to choose from, and one for any other.

import type { CSSProperties } from "react";
import { t } from "../../../shared/i18n";

interface Props {
    colors: string[];
    /** Hex; empty for the default, shown as `fallback`. */
    value: string;
    fallback?: string;
    onChange: (color: string) => void;
}

export function Swatches({ colors, value, fallback = "var(--rm-ink)", onChange }: Props) {
    const custom = value !== "" && !colors.includes(value);
    return (
        <div className="rm-palette" role="radiogroup" aria-label={t("Colour")}>
            {colors.map((color) => (
                <button
                    key={color}
                    type="button"
                    role="radio"
                    aria-checked={value === color}
                    aria-label={color || t("Default colour")}
                    title={color ? undefined : t("Default colour")}
                    style={{ "--swatch": color || fallback } as CSSProperties}
                    onClick={() => onChange(color)}
                />
            ))}
            <label
                className={custom ? "custom active" : "custom"}
                title={t("Another colour")}
                style={custom ? ({ "--swatch": value } as CSSProperties) : undefined}
            >
                <input
                    type="color"
                    aria-label={t("Another colour")}
                    value={value || "#888888"}
                    onChange={(e) => onChange(e.target.value)}
                />
            </label>
        </div>
    );
}
