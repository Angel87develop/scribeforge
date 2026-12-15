/// The sheet on the table: what is painted, and over it what is picked, its
/// handles and the lines where the printer cuts and folds.

import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from "react";
import { t } from "../../../shared/i18n";
import { paintCover } from "../engine/paint";
import type { CameraState } from "../hooks/useCamera";
import type { ChangeCover } from "../hooks/useCover";
import { fromScreen, toScreen } from "../lib/camera";
import { itemAt, moved, resized, turnedTo, type Guide, type Handle } from "../lib/move";
import { changeItem, PANELS, round, type BookNames, type Cover, type CoverItem } from "../lib/model";
import { cornersOf } from "../lib/print";
import type { Box, Point, Sheet } from "../lib/sheet";
import { Frame } from "./Frame";

interface Props {
    cover: Cover;
    sheet: Sheet;
    names: BookNames;
    pictures: ReadonlyMap<string, ImageBitmap>;
    view: CameraState;
    /** Show where it is cut and folded; otherwise, what the reader sees. */
    guides: boolean;
    picked: string | null;
    editable: boolean;
    onPick: (id: string | null) => void;
    onChange: ChangeCover;
    onWrite: () => void;
}

/** What the pointer is doing. */
type Gesture =
    | { kind: "pan"; last: Point; moved: boolean }
    | { kind: "move" | "turn"; from: CoverItem; start: Point; key: string; moved: boolean }
    | { kind: "size"; handle: Handle; from: CoverItem; start: Point; key: string; moved: boolean };

/** Pixels that the pointer moves before something follows it. */
const STEADY = 4;
/** Pixels from a line for it to attract. */
const REACH = 7;
/** Where more detail is not seen: pixels per millimetre of the drawing. */
const DETAIL = [2, 4, 8];

let gestures = 0;

export function Stage({ cover, sheet, names, pictures, view, guides, picked, editable, onPick, onChange, onWrite }: Props) {
    const { camera, size, setSize, zoom, pan } = view;
    const root = useRef<HTMLDivElement>(null);
    const canvas = useRef<HTMLCanvasElement>(null);
    const gesture = useRef<Gesture | null>(null);
    const [lines, setLines] = useState<Guide[]>([]);
    const [over, setOver] = useState<string | null>(null);
    const [busy, setBusy] = useState<Gesture["kind"] | null>(null);

    useLayoutEffect(() => {
        const el = root.current!;
        const measure = () => setSize({ w: el.clientWidth, h: el.clientHeight });
        measure();
        const watch = new ResizeObserver(measure);
        watch.observe(el);
        return () => watch.disconnect();
    }, [setSize]);

    // ---- Paint -------------------------------------------------------------

    useEffect(() => {
        const el = canvas.current;
        if (!el || !size.w) return;
        const frame = requestAnimationFrame(() => {
            const dpr = window.devicePixelRatio || 1;
            const [w, h] = [Math.round(size.w * dpr), Math.round(size.h * dpr)];
            if (el.width !== w || el.height !== h) Object.assign(el, { width: w, height: h });
            const c = el.getContext("2d")!;
            const k = camera.k * dpr;
            c.setTransform(1, 0, 0, 1, 0, 0);
            c.clearRect(0, 0, w, h);
            c.setTransform(k, 0, 0, k, camera.x * dpr, camera.y * dpr);
            const cut = guides ? 0 : sheet.bleed;
            const [x, y, sw, sh] = [cut, cut, sheet.width - cut * 2, sheet.height - cut * 2];
            c.save();
            c.shadowColor = "rgba(30,20,8,0.42)";
            c.shadowBlur = 26 * dpr;
            c.shadowOffsetY = 9 * dpr;
            c.fillStyle = "#ffffff";
            c.fillRect(x, y, sw, sh);
            c.restore();
            c.save();
            c.beginPath();
            c.rect(x, y, sw, sh);
            c.clip();
            paintCover(c, cover, sheet, { book: names, pictures, k, artK: DETAIL.find((d) => d >= k) ?? DETAIL[DETAIL.length - 1], hints: true });
            c.restore();
        });
        return () => cancelAnimationFrame(frame);
    }, [cover, sheet, names, pictures, camera, size, guides]);

    // ---- The wheel ---------------------------------------------------------

    useEffect(() => {
        const el = root.current!;
        const onWheel = (e: WheelEvent) => {
            e.preventDefault();
            const { left, top } = el.getBoundingClientRect();
            if (e.ctrlKey || e.metaKey) zoom(Math.exp(-Math.max(-120, Math.min(120, e.deltaY)) * 0.0022), [e.clientX - left, e.clientY - top]);
            else pan(e.shiftKey ? -e.deltaY : -e.deltaX, e.shiftKey ? 0 : -e.deltaY);
        };
        el.addEventListener("wheel", onWheel, { passive: false });
        return () => el.removeEventListener("wheel", onWheel);
    }, [zoom, pan]);

    // ---- The pointer -------------------------------------------------------

    const placeOf = (e: PointerEvent | React.MouseEvent): Point => {
        const { left, top } = root.current!.getBoundingClientRect();
        return [e.clientX - left, e.clientY - top];
    };
    const onSheet = (at: Point) => fromScreen(camera, at);
    const item = cover.items.find((i) => i.id === picked && sheet.panels[i.panel]) ?? null;

    const onDown = (e: PointerEvent<HTMLDivElement>) => {
        if (e.button > 1) return;
        const at = placeOf(e);
        const start = onSheet(at);
        root.current!.setPointerCapture(e.pointerId);
        root.current!.focus({ preventScroll: true });
        const key = `#${++gestures}`;
        const handle = (e.target as Element).closest("[data-handle]")?.getAttribute("data-handle");
        if (e.button === 1) gesture.current = { kind: "pan", last: at, moved: true };
        else if (handle && item) {
            gesture.current =
                handle === "turn" ? { kind: "turn", from: item, start, key, moved: false } : { kind: "size", handle: handle.split(",").map(Number) as Handle, from: item, start, key, moved: false };
        } else {
            // What is picked goes first: it can be under something else.
            const under = itemAt(cover, sheet, start, 3 / camera.k);
            const same = item && !item.locked && itemAt({ ...cover, items: [item] }, sheet, start, 3 / camera.k);
            const hit = same ? item : under;
            if (hit?.id !== picked) onPick(hit?.id ?? null);
            gesture.current = hit && editable ? { kind: "move", from: hit, start, key, moved: false } : { kind: "pan", last: at, moved: false };
        }
    };

    const onMove = (e: PointerEvent<HTMLDivElement>) => {
        const at = placeOf(e);
        const g = gesture.current;
        if (!g) {
            const under = itemAt(cover, sheet, onSheet(at), 3 / camera.k);
            setOver(under?.id ?? null);
            return;
        }
        if (g.kind === "pan") {
            const [dx, dy] = [at[0] - g.last[0], at[1] - g.last[1]];
            if (!g.moved && Math.hypot(dx, dy) < STEADY) return;
            g.moved = true;
            g.last = at;
            setBusy("pan");
            pan(dx, dy);
            return;
        }
        const now = onSheet(at);
        const by: Point = [now[0] - g.start[0], now[1] - g.start[1]];
        if (!g.moved && Math.hypot(...by) * camera.k < STEADY) return;
        g.moved = true;
        setBusy(g.kind);
        if (g.kind === "move") {
            // With Shift, only along one way.
            if (e.shiftKey) by[Math.abs(by[0]) > Math.abs(by[1]) ? 1 : 0] = 0;
            const { item: next, guides: found } = moved(cover, sheet, g.from, by, e.altKey ? 0 : REACH / camera.k);
            setLines(found);
            onChange((old) => changeItem(old, g.from.id, { panel: next.panel, x: next.x, y: next.y }), g.key);
        } else if (g.kind === "size") {
            const next = resized(sheet, g.from, g.handle, by, e.shiftKey);
            onChange((old) => changeItem(old, g.from.id, next), g.key);
        } else {
            const next = turnedTo(sheet, g.from, now, e.shiftKey);
            onChange((old) => changeItem(old, g.from.id, { turn: next.turn }), g.key);
        }
    };

    const onUp = () => {
        gesture.current = null;
        setBusy(null);
        setLines([]);
    };

    const hovered = !busy && over && over !== picked ? cover.items.find((i) => i.id === over && sheet.panels[i.panel]) : null;
    const px = (p: Point) => toScreen(camera, p);

    return (
        <div
            ref={root}
            className="cv-stage"
            tabIndex={0}
            role="application"
            aria-label={t("Cover of the book")}
            data-busy={busy ?? undefined}
            data-over={hovered || (over && over === picked) ? "" : undefined}
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={onUp}
            onPointerLeave={() => !gesture.current && setOver(null)}
            onDoubleClick={() => item?.kind === "text" && onWrite()}
        >
            <canvas ref={canvas} />
            <svg width={size.w} height={size.h} aria-hidden="true">
                {guides && <CutLines sheet={sheet} px={px} k={camera.k} />}
                {hovered && <polygon className="cv-hover" points={cornersOf(hovered, sheet).map((p) => px(p).join(",")).join(" ")} />}
                {lines.map(({ axis, at }) => {
                    const [x, y] = px([at, at]);
                    return axis === "x" ? <line key={`x${at}`} className="cv-snap" x1={x} x2={x} y1={0} y2={size.h} /> : <line key={`y${at}`} className="cv-snap" y1={y} y2={y} x1={0} x2={size.w} />;
                })}
                {item && <Frame item={item} sheet={sheet} camera={camera} handles={editable && !item.locked && busy !== "move"} turning={busy === "turn"} />}
            </svg>
            <PanelNames sheet={sheet} px={px} top={guides ? 0 : sheet.bleed} />
        </div>
    );
}

/** What the knife takes away, and where the paper is folded. */
function CutLines({ sheet, px, k }: { sheet: Sheet; px: (p: Point) => Point; k: number }) {
    const { bleed, width, height, panels } = sheet;
    const [x, y] = px([0, 0]);
    const [cx, cy] = px([bleed, bleed]);
    const rect = (x: number, y: number, w: number, h: number) => `M${x} ${y}h${w}v${h}h${-w}z`;
    const inner = [cx, cy, (width - bleed * 2) * k, (height - bleed * 2) * k] as const;
    const folds = [...new Set((Object.values(panels) as Box[]).map((box) => round(box.x, 3)))].filter((at) => at > bleed + 0.01);
    return (
        <g className="cv-lines">
            <path className="cv-bleed" fillRule="evenodd" d={rect(x, y, width * k, height * k) + rect(...inner)} />
            <rect x={inner[0]} y={inner[1]} width={inner[2]} height={inner[3]} />
            {folds.map((at) => {
                const [fx, fy] = px([at, 0]);
                return <line key={at} x1={fx} x2={fx} y1={fy} y2={fy + height * k} />;
            })}
        </g>
    );
}

function PanelNames({ sheet, px, top }: { sheet: Sheet; px: (p: Point) => Point; top: number }) {
    return (
        <div className="cv-names" aria-hidden="true">
            {PANELS.map(({ id, name }) => {
                const box = sheet.panels[id];
                if (!box) return null;
                const [x, y] = px([box.x + box.w / 2, top]);
                return (
                    <span key={id} style={{ left: x, top: y }}>
                        {id === "spine" ? t("Spine · {n} mm", { n: round(box.w, 1) }) : t(name)}
                    </span>
                );
            })}
        </div>
    );
}
