/// The structured part of a sheet: one row per field (label and value, both
/// editable), plus relationships to other documents ("sister of" → Ana).
/// Changes are handed to the parent, which saves them.

import { useMemo } from "react";
import type { DocumentMetaDto, Sheet } from "../../shared/ipc";
import { t } from "../../shared/i18n";
import { IconClose, IconOpen, IconPlus } from "../../shared/ui/Icons";
import { isRootKind } from "../Binder/binderTree";
import "../Organization/organization.css";
import { FieldValue } from "./components/FieldValue";
import { specOf } from "./lib/kinds";
import { RelationsFromOthers } from "./RelationsFromOthers";
import { useSheets } from "./sheets";

export interface SheetFormProps {
    sheet: Sheet;
    documentId: string;
    binder: DocumentMetaDto[];
    editable: boolean;
    onChange: (sheet: Sheet) => void;
    onOpenDocument: (id: string) => void;
}

export function SheetForm({ sheet, documentId, binder, editable, onChange, onOpenDocument }: SheetFormProps) {
    const kind = useSheets().kindOf(sheet.kind);

    // Relationship targets: sheets first, then every other document.
    const targets = useMemo(() => {
        const docs = binder.filter((d) => !d.in_trash && !isRootKind(d.kind) && d.id !== documentId);
        return [...docs.filter((d) => d.sheet_kind), ...docs.filter((d) => !d.sheet_kind)];
    }, [binder, documentId]);

    const setField = (i: number, patch: Partial<Sheet["fields"][number]>) =>
        onChange({ ...sheet, fields: sheet.fields.map((f, j) => (j === i ? { ...f, ...patch } : f)) });
    const setRelation = (i: number, patch: Partial<Sheet["relations"][number]>) =>
        onChange({ ...sheet, relations: sheet.relations.map((r, j) => (j === i ? { ...r, ...patch } : r)) });

    return (
        <div className="sheet-body">
            <div className="sheet-fields">
                {sheet.fields.map((f, i) => (
                    <div key={i} className="sheet-field">
                        <input
                            className="sheet-label"
                            value={f.label}
                            readOnly={!editable}
                            placeholder={t("Field")}
                            aria-label={t("Field name")}
                            onChange={(e) => setField(i, { label: e.target.value })}
                        />
                        <FieldValue label={f.label} value={f.value} spec={specOf(kind, f.label)} editable={editable} onChange={(value) => setField(i, { value })} />
                        {editable && (
                            <button
                                type="button"
                                className="defs-btn"
                                title={t("Remove field")}
                                aria-label={t("Remove {name}", { name: f.label })}
                                onClick={() => onChange({ ...sheet, fields: sheet.fields.filter((_, j) => j !== i) })}
                            >
                                <IconClose size={11} />
                            </button>
                        )}
                    </div>
                ))}
                {editable && (
                    <button
                        type="button"
                        className="defs-add"
                        onClick={() => onChange({ ...sheet, fields: [...sheet.fields, { label: "", value: "" }] })}
                    >
                        <IconPlus size={12} /> {t("Add field")}
                    </button>
                )}
            </div>

            <div className="sheet-relations">
                <h4>{t("Relationships")}</h4>
                {sheet.relations.map((r, i) => {
                    const target = binder.find((d) => d.id === r.target);
                    return (
                        <div key={i} className="sheet-relation">
                            <input
                                type="text"
                                value={r.label}
                                readOnly={!editable}
                                placeholder={t("e.g. sister of")}
                                aria-label={t("Relationship")}
                                onChange={(e) => setRelation(i, { label: e.target.value })}
                            />
                            <select
                                value={r.target}
                                disabled={!editable}
                                onChange={(e) => setRelation(i, { target: e.target.value })}
                            >
                                {!target && <option value={r.target}>{t("(deleted document)")}</option>}
                                {targets.map((d) => (
                                    <option key={d.id} value={d.id}>
                                        {d.title}
                                    </option>
                                ))}
                            </select>
                            {target && (
                                <button
                                    type="button"
                                    className="defs-btn"
                                    title={t("Open {title}", { title: target.title })}
                                    onClick={() => onOpenDocument(target.id)}
                                >
                                    <IconOpen size={12} />
                                </button>
                            )}
                            {editable && (
                                <button
                                    type="button"
                                    className="defs-btn"
                                    title={t("Remove relationship")}
                                    onClick={() =>
                                        onChange({ ...sheet, relations: sheet.relations.filter((_, j) => j !== i) })
                                    }
                                >
                                    <IconClose size={11} />
                                </button>
                            )}
                        </div>
                    );
                })}
                <RelationsFromOthers documentId={documentId} own={sheet.relations} binder={binder} onOpenDocument={onOpenDocument} />
                {editable && targets.length > 0 && (
                    <button
                        type="button"
                        className="defs-add"
                        onClick={() =>
                            onChange({ ...sheet, relations: [...sheet.relations, { target: targets[0].id, label: "" }] })
                        }
                    >
                        <IconPlus size={12} /> {t("Add relationship")}
                    </button>
                )}
            </div>
        </div>
    );
}
