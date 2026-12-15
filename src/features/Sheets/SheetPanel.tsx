/// The sheet of a document, shown above its free text: what it is, its fields
/// and its relationships (`SheetForm`).

import { useState } from "react";
import { t } from "../../shared/i18n";
import { IconChevronDown, IconChevronRight, IconRelations } from "../../shared/ui/Icons";
import { DocIcon } from "../Binder/DocIcons";
import "../Organization/organization.css";
import { mapOf } from "./lib/kinds";
import { SheetForm, type SheetFormProps } from "./SheetForm";
import { useSheets } from "./sheets";

interface Props extends SheetFormProps {
    onRemove: () => void;
}

const OPEN_KEY = "sf.sheet.open";

export function SheetPanel({ onRemove, ...form }: Props) {
    const { sheet, documentId, editable } = form;
    const { kindOf, openMap } = useSheets();
    const [open, setOpen] = useState(() => localStorage.getItem(OPEN_KEY) !== "0");
    const toggle = () => {
        localStorage.setItem(OPEN_KEY, open ? "0" : "1");
        setOpen(!open);
    };

    const kind = kindOf(sheet.kind);
    const name = sheet.kind === "character" ? t("Character sheet") : sheet.kind === "place" ? t("Place sheet") : kind.name;

    return (
        <section className={`sheet-panel${open ? "" : " collapsed"}`} aria-label={name}>
            <header className="sheet-head">
                <button type="button" className="sheet-toggle" onClick={toggle} aria-expanded={open}>
                    {open ? <IconChevronDown size={13} /> : <IconChevronRight size={13} />}
                    <DocIcon id={kind.docIcon} size={14} />
                    {name}
                </button>
                {open && (
                    <button type="button" className="link-btn sheet-remove sheet-map" onClick={() => openMap(mapOf(sheet.kind), documentId)}>
                        <IconRelations size={12} /> {t("See on the map")}
                    </button>
                )}
                {open && editable && (
                    <button
                        type="button"
                        className="link-btn sheet-remove"
                        onClick={() => {
                            if (confirm(t("Remove the sheet fields from this document? Its text is kept."))) onRemove();
                        }}
                    >
                        {t("Remove sheet")}
                    </button>
                )}
            </header>
            {open && <SheetForm {...form} />}
        </section>
    );
}
