/// The types, on the left of the gallery: how many sheets there are of each
/// one, and the button to make another.

import { useState } from "react";
import type { SheetDto } from "../../../shared/ipc";
import { t } from "../../../shared/i18n";
import { IconPlus, IconSheets } from "../../../shared/ui/Icons";
import { noKind, type SheetKindInfo } from "../lib/kinds";
import { ALL } from "../lib/library";
import type { Preset } from "../lib/presets";
import { Emblem } from "./Emblem";
import { Presets } from "./Presets";

interface Props {
    sheets: SheetDto[];
    kinds: SheetKindInfo[];
    /** The one whose sheets are in the gallery. */
    shown: string;
    /** There are sheets whose type was deleted. */
    orphans: boolean;
    editable: boolean;
    onChoose: (id: string) => void;
    onAdd: (preset: Preset | null) => void;
}

export function TypeList({ sheets, kinds, shown, orphans, editable, onChoose, onAdd }: Props) {
    const [picking, setPicking] = useState(false);
    const rows = orphans ? [...kinds, noKind()] : kinds;
    const row = (id: string, name: string, icon: React.ReactNode, color: string, n: number) => (
        <button key={id} type="button" className="sl-type" aria-current={shown === id} onClick={() => onChoose(id)}>
            <i style={{ color }}>{icon}</i>
            <span>{name}</span>
            <small>{n}</small>
        </button>
    );
    return (
        <nav className="rm-float sl-types" aria-label={t("Types of sheet")}>
            <div className="sl-types-list">
                {row(ALL, t("All the sheets"), <IconSheets size={17} />, "var(--text-secondary)", sheets.length)}
                <hr />
                {rows.map((k) =>
                    row(
                        k.id,
                        k.plural,
                        <Emblem id={k.icon} size={17} />,
                        k.color,
                        sheets.filter((s) => (k.id === "other" ? !kinds.some((x) => x.id === s.kind) : s.kind === k.id)).length,
                    ),
                )}
            </div>
            {editable && (
                <button type="button" className="sl-new-type" onClick={() => setPicking(true)}>
                    <IconPlus size={13} /> {t("New type of sheet…")}
                </button>
            )}
            {picking && (
                <Presets
                    onPick={(p) => {
                        setPicking(false);
                        onAdd(p);
                    }}
                    onClose={() => setPicking(false)}
                />
            )}
        </nav>
    );
}
