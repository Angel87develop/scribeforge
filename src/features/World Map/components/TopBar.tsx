/// Over the map: the way out, its name, the way back, and what is done with
/// the whole of it.

import { useState, type ReactNode } from "react";
import { t } from "../../../shared/i18n";
import { IconClose, IconExport, IconRedo, IconUndo } from "../../../shared/ui/Icons";
import { useEditor } from "../hooks/useEditor";
import { Popover } from "../../Relationship Map/components/Popover";
import { IconMaps, IconStyle } from "./icons";

export interface PictureWish {
    width: number;
    type: "image/png" | "image/jpeg";
}

interface Props {
    onClose: () => void;
    onMaps: () => void;
    styling: boolean;
    onStyle: () => void;
    onExport: (wish: PictureWish) => void;
}

const SIZES = [
    { width: 2048, name: "Screen" },
    { width: 4096, name: "Page" },
    { width: 8192, name: "Poster" },
];

export function TopBar({ onClose, onMaps, styling, onStyle, onExport }: Props) {
    const editor = useEditor();
    const { map, readOnly } = editor;
    const button = (title: string, icon: ReactNode, onClick: () => void, off = false, active = false) => (
        <button type="button" className={`rm-button${active ? " active" : ""}`} title={title} aria-label={title} disabled={off} onClick={onClick}>
            {icon}
        </button>
    );
    return (
        <header className="wm-top">
            <div className="wm-top-side">
                <button type="button" className="rm-float rm-back" title={t("Back to the text (Ctrl+Shift+A)")} onClick={onClose}>
                    <IconClose size={13} /> {t("Close map")}
                </button>
                <div className="rm-float rm-buttons">
                    {button(t("All the maps"), <IconMaps size={16} />, onMaps)}
                    {!readOnly && (
                        <>
                            <span className="rm-sep" />
                            {button(t("Undo (Ctrl+Z)"), <IconUndo size={16} />, editor.undo, !editor.canUndo)}
                            {button(t("Redo (Ctrl+Y)"), <IconRedo size={16} />, editor.redo, !editor.canRedo)}
                        </>
                    )}
                </div>
            </div>
            <div className="rm-float wm-name">
                <input
                    type="text"
                    value={map.name}
                    readOnly={readOnly}
                    aria-label={t("Name of the map")}
                    placeholder={t("Map without a name")}
                    style={{ width: `${Math.min(44, Math.max(12, map.name.length + 2))}ch` }}
                    onChange={(e) => editor.change((m) => ({ ...m, name: e.target.value }), "name")}
                    onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
                />
            </div>
            <div className="wm-top-side end">
                <div className="rm-float rm-buttons">
                    {button(t("Style of the map"), <IconStyle size={17} />, onStyle, false, styling)}
                    <Popover title={t("Save as a picture…")} icon={<IconExport size={16} />} side="down">
                        {(close) => <PictureMenu ratio={map.height / map.width} onPick={(wish) => (close(), onExport(wish))} />}
                    </Popover>
                </div>
            </div>
        </header>
    );
}

function PictureMenu({ ratio, onPick }: { ratio: number; onPick: (wish: PictureWish) => void }) {
    const [type, setType] = useState<PictureWish["type"]>("image/png");
    return (
        <div className="wm-export">
            <div className="wm-segment" role="radiogroup" aria-label={t("Format")}>
                {(["image/png", "image/jpeg"] as const).map((id) => (
                    <button key={id} type="button" role="radio" aria-checked={id === type} onClick={() => setType(id)}>
                        {id === "image/png" ? "PNG" : "JPEG"}
                    </button>
                ))}
            </div>
            {SIZES.map(({ width, name }) => (
                <button key={width} type="button" className="wm-size" onClick={() => onPick({ width, type })}>
                    {t(name)}
                    <small>
                        {width} × {Math.round(width * ratio)}
                    </small>
                </button>
            ))}
        </div>
    );
}
