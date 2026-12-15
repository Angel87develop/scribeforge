/// How the map is looked at: zoom, all of it, the lock, and a small drawing of
/// everything that shows where the screen is.

import { useRef } from "react";
import { t } from "../../../shared/i18n";
import { IconFit, IconLock, IconMinimap, IconMinus, IconPlus, IconUnlock } from "../../../shared/ui/Icons";
import { around, grow, type Box, type Point } from "../lib/geometry";
import type { Scene } from "../hooks/useScene";
import type { View } from "../hooks/useView";

interface Props {
    /** Distance from the left edge, beside the panel. */
    left: number;
    zoom: number;
    onZoom: (factor: number) => void;
    onZoomReset: () => void;
    onFit: () => void;
    /** What `onFit` does, in the words of what is shown. */
    fitTitle?: string;
    locked?: boolean;
    /** False when the project is open only for reading. */
    canUnlock?: boolean;
    /** Absent for what cannot be locked. */
    onLock?: (locked: boolean) => void;
    minimap: boolean;
    onMinimap: (shown: boolean) => void;
}

export function ZoomBar({ left, zoom, onZoom, onZoomReset, onFit, fitTitle = t("See the whole map"), locked, canUnlock, onLock, minimap, onMinimap }: Props) {
    const lockTitle = !canUnlock ? t("The project is open read-only.") : locked ? t("Unlock the map") : t("Lock the map");
    return (
        <div className="rm-float rm-zoom" style={{ left }}>
            <button type="button" className="rm-button" title={t("Zoom in")} aria-label={t("Zoom in")} onClick={() => onZoom(1.25)}>
                <IconPlus size={15} />
            </button>
            <button type="button" className="rm-zoom-value" title={t("Actual size")} onClick={onZoomReset}>
                {Math.round(zoom * 100)}%
            </button>
            <button type="button" className="rm-button" title={t("Zoom out")} aria-label={t("Zoom out")} onClick={() => onZoom(1 / 1.25)}>
                <IconMinus size={15} />
            </button>
            <span className="rm-sep" />
            <button type="button" className="rm-button" title={fitTitle} aria-label={fitTitle} onClick={onFit}>
                <IconFit size={15} />
            </button>
            {onLock && (
                <button
                    type="button"
                    className={`rm-button${locked ? " active" : ""}`}
                    title={lockTitle}
                    aria-label={lockTitle}
                    aria-pressed={locked}
                    disabled={!canUnlock}
                    onClick={() => onLock(!locked)}
                >
                    {locked ? <IconLock size={15} /> : <IconUnlock size={15} />}
                </button>
            )}
            <button
                type="button"
                className={`rm-button${minimap ? " active" : ""}`}
                title={t("Overview")}
                aria-label={t("Overview")}
                aria-pressed={minimap}
                onClick={() => onMinimap(!minimap)}
            >
                <IconMinimap size={15} />
            </button>
        </div>
    );
}

const WIDTH = 184;
const HEIGHT = 120;

interface MinimapProps {
    scene: {
        boxes: Scene["boxes"];
        items: { id: string }[];
        cast: { id: string; color: string }[];
    };
    view: View;
    /** Size of the canvas on screen. */
    size: { w: number; h: number };
    onGo: (middle: Point) => void;
}

export function Minimap({ scene, view, size, onGo }: MinimapProps) {
    const svg = useRef<SVGSVGElement>(null);
    const screen: Box = { x: -view.x / view.zoom, y: -view.y / view.zoom, w: size.w / view.zoom, h: size.h / view.zoom };
    const all = around(scene.boxes.values());
    if (!all) return null;
    // What is on screen always fits, until it is far from everything.
    const area = grow(around([all, screen]) ?? all, 40);
    const scale = Math.max(area.w / WIDTH, area.h / HEIGHT);
    const box = {
        x: area.x - (WIDTH * scale - area.w) / 2,
        y: area.y - (HEIGHT * scale - area.h) / 2,
    };

    const go = (e: React.PointerEvent) => {
        const r = svg.current!.getBoundingClientRect();
        onGo({ x: box.x + (e.clientX - r.left) * scale, y: box.y + (e.clientY - r.top) * scale });
    };
    return (
        <div className="rm-float rm-minimap">
            <svg
                ref={svg}
                width={WIDTH}
                height={HEIGHT}
                viewBox={`${box.x} ${box.y} ${WIDTH * scale} ${HEIGHT * scale}`}
                onPointerDown={(e) => {
                    e.currentTarget.setPointerCapture(e.pointerId);
                    go(e);
                }}
                onPointerMove={(e) => e.buttons === 1 && go(e)}
            >
                {scene.items.map((i) => {
                    const b = scene.boxes.get(i.id)!;
                    return <rect key={i.id} className="item" x={b.x} y={b.y} width={b.w} height={b.h} rx={6} />;
                })}
                {scene.cast.map((c) => {
                    const b = scene.boxes.get(c.id)!;
                    return <rect key={c.id} x={b.x} y={b.y} width={b.w} height={b.h} rx={8} fill={c.color} />;
                })}
                <rect className="screen" x={screen.x} y={screen.y} width={screen.w} height={screen.h} strokeWidth={1.5 * scale} />
            </svg>
        </div>
    );
}
