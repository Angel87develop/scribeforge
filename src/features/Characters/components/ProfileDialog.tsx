/// The dialog to edit a character or a place: the name, the colour, the
/// picture and what each one adds. Nothing is stored until Save.

import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import type { Portrait, PortraitChange, PortraitView } from "../../../shared/ipc";
import { t } from "../../../shared/i18n";
import { scaleDown } from "../../../shared/images/scaleImage";
import { usePortrait } from "../hooks/usePortrait";
import { CENTERED, initialOf, PORTRAIT_SIDE, portraitImage, type PortraitImage } from "../lib/portrait";
import { PALETTE } from "../lib/palette";
import { PortraitEditor } from "./PortraitEditor";
import "../../../shared/styles/dialogs.css";
import "../characters.css";

export interface ProfileChange extends PortraitChange {
    id: string;
    name: string;
    color?: string;
}

interface Props {
    title: string;
    id: string;
    name: string;
    color: string;
    portrait: Portrait | null;
    /** Instead of the initial while there is no picture. */
    emblem?: ReactNode;
    /** Show how the name will look in the text. */
    sample?: boolean;
    /** More fields, under the name. */
    children: ReactNode;
    /** True when the change was stored. */
    onSave: (change: ProfileChange) => Promise<boolean>;
    onOpenSheet: () => void;
    onClose: () => void;
    onError: (msg: string) => void;
}

const inColor = (color: string) => ({ "--character": color }) as CSSProperties;

export function ProfileDialog(props: Props) {
    const { title, id, portrait, emblem, sample, children, onSave, onOpenSheet, onClose, onError } = props;
    const [name, setName] = useState(props.name);
    const [color, setColor] = useState(props.color);
    const [view, setView] = useState<PortraitView>(portrait ?? CENTERED);
    /** A newly picked image, or "none" once the picture is removed. */
    const [picked, setPicked] = useState<PortraitImage | "none" | null>(null);
    const [saving, setSaving] = useState(false);

    const stored = usePortrait(portrait?.id);
    const image = picked === "none" ? null : (picked ?? stored);
    const custom = !PALETTE.includes(color);

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.key === "Escape") onClose();
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [onClose]);

    async function pick(file: File) {
        try {
            setPicked(await portraitImage(await scaleDown(file, PORTRAIT_SIDE, "image/webp")));
            setView(CENTERED);
        } catch {
            onError(t("The image could not be read."));
        }
    }

    async function save() {
        if (!name.trim()) return;
        setSaving(true);
        const change: ProfileChange = { id, name };
        if (color !== props.color) change.color = color;
        if (picked === "none") change.remove_portrait = true;
        else {
            if (picked) change.portrait = picked.url;
            change.portrait_view = { x: view.x, y: view.y, zoom: view.zoom };
        }
        if (await onSave(change)) onClose();
        else setSaving(false);
    }

    return (
        <div className="overlay-root" onMouseDown={onClose}>
            <form
                className="dialog character-dialog"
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
                <div className="dialog-body character-body">
                    <PortraitEditor
                        image={image}
                        view={view}
                        emblem={emblem ?? initialOf(name)}
                        color={color}
                        onView={setView}
                        onPick={(f) => void pick(f)}
                        onRemove={() => setPicked("none")}
                    />
                    <div>
                        <label className="form-field">
                            <span className="form-field-label">{t("Name")}</span>
                            <input type="text" autoFocus value={name} onChange={(e) => setName(e.target.value)} />
                        </label>
                        {children}
                        <div className="form-field" role="radiogroup" aria-label={t("Colour")}>
                            <span className="form-field-label">{t("Colour")}</span>
                            <div className="character-colors">
                                {PALETTE.map((c) => (
                                    <button
                                        key={c}
                                        type="button"
                                        role="radio"
                                        aria-checked={color === c}
                                        aria-label={c}
                                        className="character-color"
                                        style={inColor(c)}
                                        onClick={() => setColor(c)}
                                    />
                                ))}
                                <label
                                    className={`character-color custom${custom ? " active" : ""}`}
                                    title={t("Another colour")}
                                    style={custom ? inColor(color) : undefined}
                                >
                                    <input
                                        type="color"
                                        aria-label={t("Another colour")}
                                        value={color}
                                        onChange={(e) => setColor(e.target.value)}
                                    />
                                </label>
                            </div>
                            {sample && (
                                <p className="character-sample">
                                    <span className="sf-character" style={inColor(color)}>
                                        {name.trim() || "…"}
                                    </span>
                                </p>
                            )}
                        </div>
                    </div>
                </div>
                <div className="dialog-footer">
                    <button type="button" className="subtle character-sheet-link" onClick={onOpenSheet}>
                        {t("Open sheet")}
                    </button>
                    <button type="button" onClick={onClose}>
                        {t("Cancel")}
                    </button>
                    <button type="submit" className="primary" disabled={saving || !name.trim()}>
                        {t("Save")}
                    </button>
                </div>
            </form>
        </div>
    );
}
