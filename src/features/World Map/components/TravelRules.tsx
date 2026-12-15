/// How fast each way of travelling is, and how the days of the story are
/// counted. The same for every map.

import { useEffect, useRef, useState } from "react";
import { t } from "../../../shared/i18n";
import { IconPlus, IconTrash } from "../../../shared/ui/Icons";
import type { Calendar, TravelMode, TravelRules as Rules } from "../lib/model";
import { MODES } from "../lib/open";

/** English; translated when shown. */
const MEDIUMS: { id: TravelMode["medium"]; name: string }[] = [
    { id: "land", name: "By land" },
    { id: "sea", name: "By water" },
    { id: "air", name: "By air" },
];

interface Props {
    rules: Rules;
    readOnly: boolean;
    onSave: (rules: Rules) => void;
    onClose: () => void;
}

export function TravelRules({ rules, readOnly, onSave, onClose }: Props) {
    const [modes, setModes] = useState(() => rules.modes.map((m) => ({ ...m, name: t(m.name) })));
    const [usual, setUsual] = useState(rules.usual);
    const [calendar, setCalendar] = useState(rules.calendar);

    const latest = useRef(onClose);
    latest.current = onClose;
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => e.key === "Escape" && latest.current();
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, []);

    const save = () => {
        const clean = modes
            .map((m) => {
                const name = m.name.trim();
                // The ones of the app keep being translated.
                const known = MODES.find((x) => x.id === m.id);
                return { ...m, name: known && t(known.name) === name ? known.name : name, unit: m.unit.trim() };
            })
            .filter((m) => m.name && m.perDay > 0);
        const list = clean.length ? clean : MODES;
        const months = calendar.months.map((m) => ({ ...m, name: m.name.trim() })).filter((m) => m.name && m.days > 0);
        onSave({ modes: list, usual: list.some((m) => m.id === usual) ? usual : list[0].id, calendar: { kind: months.length ? calendar.kind : "real", months } });
        onClose();
    };

    return (
        <div className="overlay-root" onMouseDown={onClose}>
            <form
                className="dialog wm-rules"
                role="dialog"
                aria-label={t("Speeds and calendar")}
                onMouseDown={(e) => e.stopPropagation()}
                onSubmit={(e) => {
                    e.preventDefault();
                    save();
                }}
            >
                <div className="dialog-header">
                    <span className="dialog-title">{t("Speeds and calendar")}</span>
                </div>
                <div className="dialog-body">
                    <fieldset disabled={readOnly}>
                    <h3>{t("What is covered in a day")}</h3>
                    <Modes modes={modes} onChange={setModes} />
                    <label className="form-field">
                        <span className="form-field-label">{t("Those whose journey is not drawn go")}</span>
                        <select value={usual} onChange={(e) => setUsual(e.target.value)}>
                            {modes.map((m) => (
                                <option key={m.id} value={m.id}>
                                    {m.name}
                                </option>
                            ))}
                        </select>
                        <small>{t("It is used to warn when a character is in two far places with too little time in between.")}</small>
                    </label>
                    <h3>{t("Calendar of the story")}</h3>
                    <Days calendar={calendar} onChange={setCalendar} />
                    </fieldset>
                </div>
                <div className="dialog-footer">
                    <button type="button" onClick={onClose}>
                        {t("Cancel")}
                    </button>
                    <button type="submit" className="primary" disabled={readOnly}>
                        {t("Save")}
                    </button>
                </div>
            </form>
        </div>
    );
}

function Modes({ modes, onChange }: { modes: TravelMode[]; onChange: (modes: TravelMode[]) => void }) {
    const set = (i: number, patch: Partial<TravelMode>) => onChange(modes.map((m, k) => (k === i ? { ...m, ...patch } : m)));
    return (
        <>
            <table>
                <tbody>
                    {modes.map((m, i) => (
                        <tr key={m.id}>
                            <td>
                                <input type="text" value={m.name} aria-label={t("Way of travelling")} onChange={(e) => set(i, { name: e.target.value })} />
                            </td>
                            <td>
                                <select value={m.medium} aria-label={t("Where it goes")} onChange={(e) => set(i, { medium: e.target.value as TravelMode["medium"] })}>
                                    {MEDIUMS.map(({ id, name }) => (
                                        <option key={id} value={id}>
                                            {t(name)}
                                        </option>
                                    ))}
                                </select>
                            </td>
                            <td className="number">
                                <input type="number" min={0} step="any" value={m.perDay || ""} aria-label={t("Distance in a day")} onChange={(e) => set(i, { perDay: Math.max(0, +e.target.value || 0) })} />
                            </td>
                            <td className="unit">
                                <input type="text" value={m.unit} aria-label={t("Unit")} onChange={(e) => set(i, { unit: e.target.value })} />
                            </td>
                            <td className="button">
                                <button type="button" className="wm-icon" disabled={modes.length < 2} title={t("Take away")} aria-label={t("Take away {name}", { name: m.name })} onClick={() => onChange(modes.filter((_, k) => k !== i))}>
                                    <IconTrash size={14} />
                                </button>
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
            <button type="button" className="link-btn" onClick={() => onChange([...modes, { id: crypto.randomUUID(), name: t("New way"), perDay: 40, unit: modes[0]?.unit ?? "km", medium: "land" }])}>
                <IconPlus size={11} /> {t("Another way of travelling")}
            </button>
        </>
    );
}

function Days({ calendar, onChange }: { calendar: Calendar; onChange: (calendar: Calendar) => void }) {
    const { kind, months } = calendar;
    const own = kind === "own";
    const set = (next: Calendar["months"]) => onChange({ ...calendar, months: next });
    const year = months.reduce((sum, m) => sum + m.days, 0);
    return (
        <>
            <label className="prefs-check">
                <input type="radio" name="wm-calendar" checked={!own} onChange={() => onChange({ ...calendar, kind: "real" })} />
                {t("The one of every day")}
            </label>
            <label className="prefs-check">
                <input type="radio" name="wm-calendar" checked={own} onChange={() => onChange({ kind: "own", months: months.length ? months : [{ name: "", days: 30 }] })} />
                {t("One of its own")}
            </label>
            {own && (
                <>
                    <table>
                        <tbody>
                            {months.map((m, i) => (
                                <tr key={i}>
                                    <td className="count">{i + 1}</td>
                                    <td>
                                        <input type="text" value={m.name} placeholder={t("Name of the month")} aria-label={t("Name of the month")} onChange={(e) => set(months.map((x, k) => (k === i ? { ...x, name: e.target.value } : x)))} />
                                    </td>
                                    <td className="number">
                                        <input
                                            type="number"
                                            min={1}
                                            max={999}
                                            value={m.days || ""}
                                            aria-label={t("Days")}
                                            onChange={(e) => set(months.map((x, k) => (k === i ? { ...x, days: Math.max(0, Math.min(999, Math.round(+e.target.value) || 0)) } : x)))}
                                        />
                                    </td>
                                    <td className="unit">{t("days")}</td>
                                    <td className="button">
                                        <button type="button" className="wm-icon" disabled={months.length < 2} title={t("Take away")} aria-label={t("Take away {name}", { name: m.name })} onClick={() => set(months.filter((_, k) => k !== i))}>
                                            <IconTrash size={14} />
                                        </button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                    <button type="button" className="link-btn" onClick={() => set([...months, { name: "", days: months[months.length - 1]?.days ?? 30 }])}>
                        <IconPlus size={11} /> {t("Another month")}
                    </button>
                    <small>{t("A year has {n} days. In the timeline, write dates such as “12 {month} 340”.", { n: year, month: months[0]?.name || "…" })}</small>
                </>
            )}
        </>
    );
}
