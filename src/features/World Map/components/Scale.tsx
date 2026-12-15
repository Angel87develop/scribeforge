/// Metric or imperial, and lengths written in the unit of the map.

import { t } from "../../../shared/i18n";
import { plainUnit, SYSTEM_UNITS, systemOf, type System } from "../lib/distance";
import { Field, Segment } from "./controls";

/** English; translated when shown. */
const SYSTEMS: { id: System; name: string }[] = [
    { id: "metric", name: "Metric" },
    { id: "imperial", name: "Imperial" },
];

const unitName = (unit: string) => ({ km: t("kilometres"), m: t("metres"), mi: t("miles"), ft: t("feet") })[unit] ?? unit;

/** Neither is chosen while the unit is one of its own, such as leagues. */
export function SystemChoice({ unit, onChange }: { unit: string; onChange: (system: System) => void }) {
    return <Segment label={t("System of measurement")} value={(systemOf(unit) ?? "") as System} options={SYSTEMS.map((s) => ({ id: s.id, name: t(s.name) }))} onChange={onChange} />;
}

interface LengthProps {
    label: string;
    value: number;
    unit: string;
    onValue: (value: number) => void;
    /** Without it the unit is only shown. */
    onUnit?: (unit: string) => void;
}

/** A number and its unit: the ones of the system, or any that is written. */
export function Length({ label, value, unit, onValue, onUnit }: LengthProps) {
    const system = systemOf(unit);
    return (
        <Field label={label}>
            <span className="wm-pair">
                <input type="number" min={0} step="any" value={value || ""} onChange={(e) => onValue(Math.max(0, +e.target.value || 0))} />
                {!onUnit ? (
                    <span className="wm-unit">{system ? unitName(plainUnit(unit)!) : unit}</span>
                ) : system ? (
                    <select value={plainUnit(unit)!} aria-label={t("Unit")} onChange={(e) => onUnit(e.target.value)}>
                        {SYSTEM_UNITS[system].map((u) => (
                            <option key={u} value={u}>
                                {unitName(u)}
                            </option>
                        ))}
                    </select>
                ) : (
                    <input type="text" value={unit} aria-label={t("Unit")} onChange={(e) => onUnit(e.target.value)} />
                )}
            </span>
        </Field>
    );
}
