/// The controls that only the cover has; the others are the ones of the maps
/// (`World Map/components/controls.tsx`).

import type { CSSProperties } from "react";
import { t } from "../../../shared/i18n";
import { FOILS, flat, isFoil } from "../engine/color";
import { forCovers } from "../lib/fonts";
import type { Cover } from "../lib/model";

/** How a colour is shown on a button. */
export const swatch = (color: string): CSSProperties => ({ background: isFoil(color) ? `linear-gradient(115deg, ${FOILS[color].stops.join(", ")})` : color });

interface ColorProps {
    label: string;
    value: string;
    /** The ones of the cover go first. */
    cover: Cover;
    /** Without the metals, for what cannot have them. */
    plain?: boolean;
    onChange: (color: string) => void;
}

export function ColorPick({ label, value, cover, plain, onChange }: ColorProps) {
    const own = [...new Set([...cover.ground.colors, "#ffffff", "#000000"])];
    const listed = own.includes(value) || (!plain && isFoil(value));
    return (
        <div className="wm-field">
            <span>{label}</span>
            <div className="wm-colors cv-colors" role="radiogroup" aria-label={label}>
                {own.map((color) => (
                    <button key={color} type="button" role="radio" aria-checked={value === color} aria-label={color} style={{ background: color }} onClick={() => onChange(color)} />
                ))}
                {!plain &&
                    Object.entries(FOILS).map(([id, { name }]) => (
                        <button key={id} type="button" role="radio" aria-checked={value === id} title={t(name)} aria-label={t(name)} style={swatch(id)} onClick={() => onChange(id)} />
                    ))}
                <label className={listed ? "custom" : "custom active"} title={t("Another colour")} style={listed ? undefined : { background: value }}>
                    <input type="color" aria-label={t("Another colour")} value={flat(value)} onChange={(e) => onChange(e.target.value)} />
                </label>
            </div>
        </div>
    );
}

export function FontPick({ value, fonts, onChange }: { value: string; fonts: readonly string[]; onChange: (font: string) => void }) {
    const best = forCovers(fonts);
    const option = (font: string) => (
        <option key={font} value={font} style={{ fontFamily: `"${font}"` }}>
            {font}
        </option>
    );
    return (
        <label className="wm-field">
            <span>{t("Font")}</span>
            <select value={value} style={{ fontFamily: `"${value}"` }} onChange={(e) => onChange(e.target.value)}>
                {!fonts.includes(value) && option(value)}
                <optgroup label={t("Good for covers")}>{best.map(option)}</optgroup>
                <optgroup label={t("All of them")}>{fonts.filter((f) => !best.includes(f)).map(option)}</optgroup>
            </select>
        </label>
    );
}
