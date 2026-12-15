/// The fields of a type, one in each row, to change them and their order.

import { useRef } from "react";
import type { FieldKind } from "../../../shared/ipc";
import { t } from "../../../shared/i18n";
import { IconChevronDown, IconClose, IconPlus } from "../../../shared/ui/Icons";
import type { DraftField } from "../lib/typeDraft";

/** How a field can be written. */
export const FIELD_KINDS: { id: FieldKind; name: string }[] = [
    { id: "", name: "Text" },
    { id: "choice", name: "One of a list" },
    { id: "check", name: "Yes or no" },
    { id: "level", name: "Level from 1 to 5" },
];

interface Props {
    fields: DraftField[];
    onChange: (fields: DraftField[]) => void;
    onAdd: () => void;
}

export function FieldRows({ fields, onChange, onAdd }: Props) {
    const list = useRef<HTMLDivElement>(null);
    const set = (key: number, patch: Partial<DraftField>) => onChange(fields.map((f) => (f.key === key ? { ...f, ...patch } : f)));
    const move = (i: number, by: number) => {
        const next = [...fields];
        next.splice(i + by, 0, ...next.splice(i, 1));
        onChange(next);
    };
    const add = () => {
        onAdd();
        requestAnimationFrame(() => list.current?.querySelector<HTMLInputElement>(".sl-field:last-child input")?.focus());
    };
    const options = t("What to choose from, with commas between them");
    return (
        <div className="form-field sl-fields">
            <span className="form-field-label">{t("Fields")}</span>
            <div ref={list}>
                {fields.map((f, i) => (
                    <div key={f.key} className="sl-field">
                        <span className="sl-order">
                            <button type="button" className="up" disabled={i === 0} title={t("Move up")} aria-label={t("Move up")} onClick={() => move(i, -1)}>
                                <IconChevronDown size={11} />
                            </button>
                            <button
                                type="button"
                                disabled={i === fields.length - 1}
                                title={t("Move down")}
                                aria-label={t("Move down")}
                                onClick={() => move(i, 1)}
                            >
                                <IconChevronDown size={11} />
                            </button>
                        </span>
                        <input
                            type="text"
                            value={f.label}
                            placeholder={t("Field")}
                            aria-label={t("Field name")}
                            onChange={(e) => set(f.key, { label: e.target.value })}
                            onKeyDown={(e) => {
                                // A list of fields is written without the mouse.
                                if (e.key !== "Enter" || i !== fields.length - 1 || !f.label.trim()) return;
                                e.preventDefault();
                                add();
                            }}
                        />
                        <select value={f.kind} aria-label={t("How it is written")} onChange={(e) => set(f.key, { kind: e.target.value as FieldKind })}>
                            {FIELD_KINDS.map((k) => (
                                <option key={k.id} value={k.id}>
                                    {t(k.name)}
                                </option>
                            ))}
                        </select>
                        <button
                            type="button"
                            className="sl-drop"
                            title={t("Remove field")}
                            aria-label={t("Remove {name}", { name: f.label })}
                            onClick={() => onChange(fields.filter((x) => x.key !== f.key))}
                        >
                            <IconClose size={12} />
                        </button>
                        {f.kind === "choice" && (
                            <input
                                type="text"
                                className="sl-options"
                                value={f.options}
                                placeholder={options}
                                aria-label={options}
                                onChange={(e) => set(f.key, { options: e.target.value })}
                            />
                        )}
                    </div>
                ))}
            </div>
            <button type="button" className="defs-add" onClick={add}>
                <IconPlus size={12} /> {t("Add field")}
            </button>
        </div>
    );
}
