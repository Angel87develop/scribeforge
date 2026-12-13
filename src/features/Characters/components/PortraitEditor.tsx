/// Choosing a portrait and the part of it that shows in the circle: drag the
/// image to move it, use the wheel or the slider to zoom, or the arrow keys.

import { useEffect, useRef, useState, type ReactNode } from "react";
import type { PortraitView } from "../../../shared/ipc";
import { t } from "../../../shared/i18n";
import { clampView, MAX_ZOOM, portraitStyle, relativeSize, type PortraitImage } from "../lib/portrait";

interface Props {
    /** Null shows the emblem instead. */
    image: PortraitImage | null;
    view: PortraitView;
    emblem: ReactNode;
    color: string;
    onView: (view: PortraitView) => void;
    onPick: (file: File) => void;
    onRemove: () => void;
}

/** Arrow keys move the image this much of the circle. */
const KEY_STEP = 0.04;
const KEYS: Record<string, [number, number]> = {
    ArrowLeft: [-KEY_STEP, 0],
    ArrowRight: [KEY_STEP, 0],
    ArrowUp: [0, -KEY_STEP],
    ArrowDown: [0, KEY_STEP],
};

export function PortraitEditor({ image, view, emblem, color, onView, onPick, onRemove }: Props) {
    const fileRef = useRef<HTMLInputElement>(null);
    const circleRef = useRef<HTMLDivElement>(null);
    const stageRef = useRef<HTMLDivElement>(null);
    const drag = useRef<{ x: number; y: number; view: PortraitView } | null>(null);
    const [dragging, setDragging] = useState(false);

    const set = (v: PortraitView) => image && onView(clampView(image.aspect, v));
    const zoomBy = useRef<(factor: number) => void>(() => undefined);
    zoomBy.current = (factor) => set({ ...view, zoom: view.zoom * factor });

    // React listens to the wheel passively, so it could not keep the dialog
    // from scrolling.
    useEffect(() => {
        const stage = stageRef.current;
        if (!stage || !image) return;
        const onWheel = (e: WheelEvent) => {
            e.preventDefault();
            zoomBy.current(Math.exp(-e.deltaY * 0.0015));
        };
        stage.addEventListener("wheel", onWheel, { passive: false });
        return () => stage.removeEventListener("wheel", onWheel);
    }, [image]);

    /** The view after moving the image by a distance in circle diameters. */
    const moved = (from: PortraitView, dx: number, dy: number): PortraitView => {
        const { w, h } = relativeSize(image?.aspect ?? 1, from.zoom);
        return { ...from, x: from.x - dx / w, y: from.y - dy / h };
    };

    return (
        <div className="portrait-editor" style={{ "--character": color } as React.CSSProperties}>
            <input
                ref={fileRef}
                type="file"
                accept="image/*"
                hidden
                onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = "";
                    if (file) onPick(file);
                }}
            />
            {image ? (
                <div
                    ref={stageRef}
                    className={`portrait-stage${dragging ? " dragging" : ""}`}
                    tabIndex={0}
                    role="application"
                    aria-label={t("Drag to choose the part that shows")}
                    title={t("Drag to choose the part that shows")}
                    onKeyDown={(e) => {
                        const step = KEYS[e.key];
                        if (!step) return;
                        e.preventDefault();
                        set(moved(view, ...step));
                    }}
                    onPointerDown={(e) => {
                        e.currentTarget.setPointerCapture(e.pointerId);
                        drag.current = { x: e.clientX, y: e.clientY, view };
                        setDragging(true);
                    }}
                    onPointerMove={(e) => {
                        const start = drag.current;
                        const size = circleRef.current?.offsetWidth;
                        if (!start || !size) return;
                        set(moved(start.view, (e.clientX - start.x) / size, (e.clientY - start.y) / size));
                    }}
                    onLostPointerCapture={() => {
                        drag.current = null;
                        setDragging(false);
                    }}
                >
                    <div ref={circleRef} className="portrait-circle">
                        <img src={image.url} alt="" draggable={false} style={portraitStyle(image.aspect, view)} />
                    </div>
                </div>
            ) : (
                <button
                    type="button"
                    className="portrait-stage empty"
                    aria-label={t("Choose image…")}
                    onClick={() => fileRef.current?.click()}
                >
                    <span className="portrait-circle">{emblem}</span>
                </button>
            )}
            {image && (
                <label className="portrait-zoom">
                    <span>{t("Zoom")}</span>
                    <input
                        type="range"
                        min={1}
                        max={MAX_ZOOM}
                        step={0.01}
                        value={view.zoom}
                        onChange={(e) => set({ ...view, zoom: Number(e.target.value) })}
                    />
                </label>
            )}
            <div className="portrait-actions">
                <button type="button" onClick={() => fileRef.current?.click()}>
                    {image ? t("Change image…") : t("Choose image…")}
                </button>
                {image && (
                    <button type="button" className="subtle" onClick={onRemove}>
                        {t("Remove")}
                    </button>
                )}
            </div>
        </div>
    );
}
