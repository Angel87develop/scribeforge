/// The small controls of the panels of the map.

import type { CSSProperties, ReactNode } from "react";
import { t } from "../../../shared/i18n";

export function Section({ title, children, aside }: { title?: string; children: ReactNode; aside?: ReactNode }) {
    return (
        <section className="wm-section">
            {title && (
                <h3>
                    {title}
                    {aside}
                </h3>
            )}
            {children}
        </section>
    );
}

interface SliderProps {
    label: string;
    value: number;
    min: number;
    max: number;
    step?: number;
    /** What is written beside it. */
    show?: (value: number) => string;
    /** Small sizes take as much of the track as big ones. */
    curve?: boolean;
    onChange: (value: number) => void;
}

export function Slider({ label, value, min, max, step = 1, show = String, curve, onChange }: SliderProps) {
    const to = (v: number) => (curve ? Math.log(v / min) / Math.log(max / min) : (v - min) / (max - min));
    const from = (k: number) => {
        const v = curve ? min * Math.pow(max / min, k) : min + (max - min) * k;
        return Math.min(max, Math.max(min, Math.round(v / step) * step));
    };
    const at = Math.min(1, Math.max(0, to(value)));
    return (
        <label className="wm-slider">
            <span>{label}</span>
            <output>{show(Math.round(value * 1000) / 1000)}</output>
            <input type="range" min={0} max={1000} value={Math.round(at * 1000)} style={{ "--at": `${at * 100}%` } as CSSProperties} onChange={(e) => onChange(Math.round(from(+e.target.value / 1000) * 1000) / 1000)} />
        </label>
    );
}

export const percent = (v: number) => `${Math.round(v * 100)} %`;

interface SegmentProps<T extends string> {
    label: string;
    value: T;
    options: { id: T; name: string; icon?: ReactNode }[];
    onChange: (value: T) => void;
}

export function Segment<T extends string>({ label, value, options, onChange }: SegmentProps<T>) {
    return (
        <div className="wm-segment" role="radiogroup" aria-label={label}>
            {options.map(({ id, name, icon }) => (
                <button key={id} type="button" role="radio" aria-checked={id === value} title={icon ? name : undefined} aria-label={name} onClick={() => onChange(id)}>
                    {icon ?? name}
                </button>
            ))}
        </div>
    );
}

export function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (value: boolean) => void }) {
    return (
        <label className="wm-toggle">
            <input type="checkbox" checked={value} onChange={(e) => onChange(e.target.checked)} />
            <span>{label}</span>
        </label>
    );
}

const COLORS = ["#b8442f", "#c98a1c", "#4f8a3a", "#238a80", "#2f6fa8", "#7a4fa0", "#b5447c", "#4b463e"];

/** Null is the one of the style of the map. */
export function Colors({ label, value, usual = true, onChange }: { label: string; value: string | null; usual?: boolean; onChange: (value: string | null) => void }) {
    const custom = value !== null && !COLORS.includes(value);
    return (
        <div className="wm-colors" role="radiogroup" aria-label={label}>
            {usual && <button type="button" role="radio" className="usual" aria-checked={value === null} title={t("The one of the style")} aria-label={t("The one of the style")} onClick={() => onChange(null)} />}
            {COLORS.map((color) => (
                <button key={color} type="button" role="radio" aria-checked={value === color} aria-label={color} style={{ background: color }} onClick={() => onChange(color)} />
            ))}
            <label className={custom ? "custom active" : "custom"} title={t("Another colour")} style={custom ? { background: value } : undefined}>
                <input type="color" aria-label={t("Another colour")} value={value ?? "#888888"} onChange={(e) => onChange(e.target.value)} />
            </label>
        </div>
    );
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
    return (
        <label className="wm-field">
            <span>{label}</span>
            {children}
        </label>
    );
}

export const Hint = ({ children }: { children: ReactNode }) => <p className="wm-hint">{children}</p>;
