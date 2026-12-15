/// What is written in a field of a sheet: text, one of a list, yes or no, or a
/// level of five, as the type of the sheet says.

import type { FieldSpec } from "../../../shared/ipc";
import { t } from "../../../shared/i18n";
import { LEVELS, levelOf, YES } from "../lib/kinds";

interface Props {
    label: string;
    value: string;
    spec: FieldSpec | undefined;
    editable: boolean;
    onChange: (value: string) => void;
}

export function FieldValue({ label, value, spec, editable, onChange }: Props) {
    const name = label || t("Value");
    if (spec?.kind === "choice") {
        const options = spec.options ?? [];
        const known = options.includes(value);
        return (
            <select className="sheet-value" value={value} disabled={!editable} aria-label={name} onChange={(e) => onChange(e.target.value)}>
                <option value="">—</option>
                {/* Written before there was a list. */}
                {value && !known && <option value={value}>{value}</option>}
                {options.map((o) => (
                    <option key={o} value={o}>
                        {o}
                    </option>
                ))}
            </select>
        );
    }
    // What was written as text before is kept until it is changed.
    if (spec?.kind === "check" && (value === "" || value === YES))
        return (
            <span className="sheet-check">
                <input type="checkbox" checked={value === YES} disabled={!editable} aria-label={name} onChange={(e) => onChange(e.target.checked ? YES : "")} />
            </span>
        );
    if (spec?.kind === "level" && (value === "" || levelOf(value) > 0))
        return (
            <span className="sheet-level" role="radiogroup" aria-label={name}>
                {LEVELS.map((n) => (
                    <button
                        key={n}
                        type="button"
                        role="radio"
                        aria-checked={levelOf(value) === n}
                        aria-label={t("{n} of {total}", { n, total: LEVELS.length })}
                        title={t("{n} of {total}", { n, total: LEVELS.length })}
                        className={n <= levelOf(value) ? "on" : ""}
                        disabled={!editable}
                        // The same one again leaves it empty.
                        onClick={() => onChange(levelOf(value) === n ? "" : String(n))}
                    />
                ))}
            </span>
        );
    return (
        <textarea
            className="sheet-value"
            value={value}
            readOnly={!editable}
            rows={Math.min(6, Math.max(1, value.split("\n").length, Math.ceil(value.length / 60)))}
            aria-label={name}
            onChange={(e) => onChange(e.target.value)}
        />
    );
}
