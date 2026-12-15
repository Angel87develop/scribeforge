/// The dialog to make or change a type of sheet: what it is called, how it
/// looks and which fields its sheets have. Nothing is stored until Save.

import { useEffect, useState, type CSSProperties } from "react";
import type { SheetType } from "../../../shared/ipc";
import { t, tn } from "../../../shared/i18n";
import { PALETTE } from "../../Characters/lib/palette";
import { draftOf, emptyField, resultOf, type DraftField } from "../lib/typeDraft";
import { useSheets } from "../sheets";
import { EMBLEMS, Emblem } from "./Emblem";
import { FieldRows } from "./FieldRows";
import "../../../shared/styles/dialogs.css";
import "../../Characters/characters.css";

interface Props {
    type: SheetType;
    isNew: boolean;
    /** How many sheets it has. */
    sheets: number;
    /** It was stored, or deleted when there is no id. */
    onDone: (id: string | null) => void;
    onClose: () => void;
}

type Look = Omit<SheetType, "id" | "fields">;

export function TypeDialog({ type, isNew, sheets, onDone, onClose }: Props) {
    const { saveType, deleteType } = useSheets();
    // Characters and places only change their fields.
    const builtIn = type.id === "character" || type.id === "place";
    const [look, setLook] = useState<Look>({ name: type.name, plural: type.plural, icon: type.icon, color: type.color });
    const [fields, setFields] = useState<DraftField[]>(() => draftOf(type.fields));
    const [saving, setSaving] = useState(false);
    const title = isNew ? t("New type of sheet") : builtIn ? t("Fields of: {type}", { type: type.plural }) : t("Edit type of sheet");

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.key === "Escape") onClose();
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [onClose]);

    async function save() {
        if (!look.name.trim()) return;
        setSaving(true);
        const result = resultOf(fields, isNew ? [] : type.fields);
        if (await saveType({ id: type.id, ...look, fields: result.fields }, isNew ? [] : result.renamed, result.removed)) onDone(type.id);
        else setSaving(false);
    }
    async function remove() {
        const kept = sheets ? ` ${tn(sheets, "Its sheet is kept, without a type.", "Its {n} sheets are kept, without a type.")}` : "";
        if (!confirm(t("Delete the type “{name}”?", { name: type.name }) + kept)) return;
        if (await deleteType(type.id)) onDone(null);
    }

    return (
        <div className="overlay-root" onMouseDown={onClose}>
            <form
                className="dialog sl-type-dialog"
                role="dialog"
                aria-label={title}
                onMouseDown={(e) => e.stopPropagation()}
                onSubmit={(e) => {
                    e.preventDefault();
                    void save();
                }}
            >
                <div className="dialog-header">
                    <span className="dialog-title">{title}</span>
                </div>
                <div className="dialog-body">
                    {!builtIn && <LookFields look={look} onLook={setLook} />}
                    <FieldRows fields={fields} onChange={setFields} onAdd={() => setFields([...fields, emptyField()])} />
                    {sheets > 0 && (
                        <p className="sl-hint">
                            {t("The sheets that there are follow: a field with another name keeps what was written, and one that is removed stays where it had something.")}
                        </p>
                    )}
                </div>
                <div className="dialog-footer">
                    {!isNew && !builtIn && (
                        <button type="button" className="subtle sl-delete-type" onClick={() => void remove()}>
                            {t("Delete type…")}
                        </button>
                    )}
                    <button type="button" onClick={onClose}>
                        {t("Cancel")}
                    </button>
                    <button type="submit" className="primary" disabled={saving || !look.name.trim()}>
                        {isNew ? t("Create") : t("Save")}
                    </button>
                </div>
            </form>
        </div>
    );
}

const inColor = (color: string) => ({ "--character": color }) as CSSProperties;

/** The names, the colour and the emblem. */
function LookFields({ look, onLook }: { look: Look; onLook: (look: Look) => void }) {
    const custom = !PALETTE.includes(look.color);
    return (
        <div className="sl-type-look">
            <div>
                <div className="sl-type-names">
                    <label className="form-field">
                        <span className="form-field-label">{t("Name of one")}</span>
                        <input
                            type="text"
                            autoFocus
                            value={look.name}
                            placeholder={t("e.g. Potion")}
                            onChange={(e) => onLook({ ...look, name: e.target.value })}
                        />
                    </label>
                    <label className="form-field">
                        <span className="form-field-label">{t("Name of several")}</span>
                        <input
                            type="text"
                            value={look.plural}
                            placeholder={look.name.trim() || t("e.g. Potions")}
                            onChange={(e) => onLook({ ...look, plural: e.target.value })}
                        />
                    </label>
                </div>
                <div className="form-field" role="radiogroup" aria-label={t("Colour")}>
                    <span className="form-field-label">{t("Colour")}</span>
                    <div className="character-colors">
                        {PALETTE.map((c) => (
                            <button
                                key={c}
                                type="button"
                                role="radio"
                                aria-checked={look.color === c}
                                aria-label={c}
                                className="character-color"
                                style={inColor(c)}
                                onClick={() => onLook({ ...look, color: c })}
                            />
                        ))}
                        <label
                            className={`character-color custom${custom ? " active" : ""}`}
                            title={t("Another colour")}
                            style={custom ? inColor(look.color) : undefined}
                        >
                            <input type="color" aria-label={t("Another colour")} value={look.color} onChange={(e) => onLook({ ...look, color: e.target.value })} />
                        </label>
                    </div>
                </div>
            </div>
            <div className="form-field">
                <span className="form-field-label">{t("Emblem")}</span>
                <div className="sl-emblems" role="radiogroup" aria-label={t("Emblem")} style={{ "--type": look.color } as CSSProperties}>
                    {Object.keys(EMBLEMS).map((id, i) => (
                        <button
                            key={id}
                            type="button"
                            role="radio"
                            aria-checked={look.icon === id}
                            aria-label={t("Emblem {n}", { n: i + 1 })}
                            onClick={() => onLook({ ...look, icon: id })}
                        >
                            <Emblem id={id} size={19} />
                        </button>
                    ))}
                </div>
            </div>
        </div>
    );
}
