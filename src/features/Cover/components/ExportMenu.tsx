/// Where the cover goes: the printer, the shops and the social networks.

import { useEffect, useRef, useState } from "react";
import { t } from "../../../shared/i18n";
import { IconExport } from "../../../shared/ui/Icons";

interface Props {
    busy: boolean;
    /** There is nothing to save. */
    off: boolean;
    onPrint: () => void;
    onFront: () => void;
    onBook: () => void;
}

export function ExportMenu({ busy, off, onPrint, onFront, onBook }: Props) {
    const [open, setOpen] = useState(false);
    const root = useRef<HTMLDivElement>(null);
    useEffect(() => {
        if (!open) return;
        const onDown = (e: PointerEvent) => !root.current?.contains(e.target as Node) && setOpen(false);
        const onKey = (e: KeyboardEvent) => {
            if (e.key !== "Escape") return;
            e.stopPropagation();
            setOpen(false);
        };
        window.addEventListener("pointerdown", onDown);
        window.addEventListener("keydown", onKey, true);
        return () => {
            window.removeEventListener("pointerdown", onDown);
            window.removeEventListener("keydown", onKey, true);
        };
    }, [open]);
    const choice = (name: string, about: string, run: () => void) => (
        <button
            type="button"
            role="menuitem"
            onClick={() => {
                setOpen(false);
                run();
            }}
        >
            <b>{name}</b>
            <small>{about}</small>
        </button>
    );
    return (
        <div ref={root} className="cv-export">
            <button type="button" className="rm-button text" aria-haspopup="menu" aria-expanded={open} disabled={busy || off} onClick={() => setOpen(!open)}>
                <IconExport size={15} /> {busy ? t("Saving…") : t("Save as…")}
            </button>
            {open && (
                <div className="rm-float" role="menu">
                    {choice(t("PDF for the printer"), t("The whole sheet, with the letters as letters and the rest at 300 points per inch"), onPrint)}
                    {choice(t("Front, for the shops"), t("A JPG of 2560 pixels. The e-book already carries it"), onFront)}
                    {choice(t("Picture of the book"), t("A PNG of the book standing, to show it around"), onBook)}
                </div>
            )}
        </div>
    );
}
