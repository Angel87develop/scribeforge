/// What opens on clicking a scene break of the text: the gallery, to change
/// that one alone, and a button to take it out.

import { useEffect } from "react";
import { createPortal } from "react-dom";
import { t } from "../../shared/i18n";
import { SceneBreakGallery } from "./SceneBreakGallery";

const WIDTH = 700;
const HEIGHT = 440;
const EDGE = 10;

interface Props {
    /** Where the break is on the screen. */
    anchor: DOMRect;
    /** Its design. */
    value: string;
    onChoose: (design: string) => void;
    onRemove: () => void;
    onClose: () => void;
}

export function SceneBreakPopover({ anchor, value, onChoose, onRemove, onClose }: Props) {
    // Escape closes this and nothing else.
    useEffect(() => {
        function onKey(e: KeyboardEvent) {
            if (e.key !== "Escape") return;
            e.preventDefault();
            e.stopImmediatePropagation();
            onClose();
        }
        window.addEventListener("keydown", onKey, true);
        return () => window.removeEventListener("keydown", onKey, true);
    }, [onClose]);

    // Below the break or above it, where there is more room.
    const below = window.innerHeight - anchor.bottom - EDGE * 2;
    const above = anchor.top - EDGE * 2;
    const height = Math.min(HEIGHT, Math.max(below, above));
    const top = below >= height ? anchor.bottom + EDGE : anchor.top - EDGE - height;
    const width = Math.min(WIDTH, window.innerWidth - EDGE * 2);
    const middle = anchor.left + anchor.width / 2 - width / 2;
    const left = Math.max(EDGE, Math.min(middle, window.innerWidth - width - EDGE));

    return createPortal(
        // React events of a portal reach the editor; its own handlers are for
        // clicks on the text.
        <div className="scene-popover-layer" onMouseDown={(e) => e.stopPropagation()} onContextMenu={(e) => e.stopPropagation()}>
            <div
                className="scene-popover-backdrop"
                onMouseDown={(e) => {
                    e.preventDefault();
                    onClose();
                }}
            />
            <div className="scene-popover" role="dialog" aria-label={t("Change this scene break")} style={{ left, top, width, height }}>
                <SceneBreakGallery
                    value={value}
                    onChoose={onChoose}
                    footer={
                        <>
                            <span>{t("Only this one changes.")}</span>
                            <button className="scene-popover-remove" onClick={onRemove}>
                                {t("Remove")}
                            </button>
                        </>
                    }
                />
            </div>
        </div>,
        document.body,
    );
}
