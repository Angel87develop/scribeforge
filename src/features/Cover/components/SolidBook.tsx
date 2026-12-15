/// The finished book, to be turned with the pointer.

import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { t } from "../../../shared/i18n";
import type { BookNames, Cover } from "../lib/model";
import { facesOf } from "../lib/mockup";
import type { Sheet } from "../lib/sheet";

interface Props {
    cover: Cover;
    sheet: Sheet;
    names: BookNames;
    pictures: ReadonlyMap<string, ImageBitmap>;
    /** How it is turned, in degrees. */
    turn: number;
    onTurn: (turn: number) => void;
}

/** A face that was drawn on a canvas. */
function Face({ side, canvas, style }: { side: string; canvas: HTMLCanvasElement | null; style: CSSProperties }) {
    const root = useRef<HTMLDivElement>(null);
    useEffect(() => {
        if (canvas) root.current!.replaceChildren(canvas);
    }, [canvas]);
    return (
        <div className={`cv-face ${side}`} style={style}>
            <div ref={root} />
        </div>
    );
}

export function SolidBook({ cover, sheet, names, pictures, turn, onTurn }: Props) {
    const root = useRef<HTMLDivElement>(null);
    const [size, setSize] = useState({ w: 0, h: 0 });
    const [tilt, setTilt] = useState(8);
    const [faces, setFaces] = useState<ReturnType<typeof facesOf> | null>(null);
    const last = useRef<[number, number] | null>(null);
    const [held, setHeld] = useState(false);

    useEffect(() => {
        const el = root.current!;
        const measure = () => setSize({ w: el.clientWidth, h: el.clientHeight });
        measure();
        const watch = new ResizeObserver(measure);
        watch.observe(el);
        return () => watch.disconnect();
    }, []);

    const { page, spine } = sheet;
    const k = Math.max(0.5, Math.min((size.h * 0.74) / page.h, (size.w * 0.5) / page.w));
    const [w, h, d] = [page.w * k, page.h * k, Math.max(spine, 1.5) * k];
    const sharp = Math.min(8, Math.ceil(k * (window.devicePixelRatio || 1) * 1.2 * 2) / 2);
    useEffect(() => {
        if (size.w) setFaces(facesOf(cover, sheet, { book: names, pictures }, sharp));
    }, [cover, sheet, names, pictures, sharp, size.w > 0]);

    const onMove = (e: PointerEvent) => {
        if (!last.current) return;
        const [x, y] = last.current;
        last.current = [e.clientX, e.clientY];
        onTurn(turn + (e.clientX - x) * 0.45);
        setTilt((old) => Math.min(50, Math.max(-50, old - (e.clientY - y) * 0.3)));
    };
    // The side that looks away from the light is darker.
    const light = (angle: number) => Math.round((0.5 - 0.5 * Math.cos(((turn + angle - 24) * Math.PI) / 180)) * 62) / 100;
    const face = (angle: number, rest: CSSProperties): CSSProperties => ({ ...rest, "--dark": light(angle) }) as CSSProperties;

    return (
        <div
            ref={root}
            className="cv-solid"
            data-held={held || undefined}
            tabIndex={0}
            role="img"
            aria-label={t("The finished book. Drag it to turn it.")}
            onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                last.current = [e.clientX, e.clientY];
                setHeld(true);
            }}
            onPointerMove={onMove}
            onPointerUp={() => {
                last.current = null;
                setHeld(false);
            }}
            onKeyDown={(e) => {
                if (e.key === "ArrowLeft" || e.key === "ArrowRight") onTurn(turn + (e.key === "ArrowLeft" ? -12 : 12));
                if (e.key === "ArrowUp" || e.key === "ArrowDown") setTilt((old) => Math.min(50, Math.max(-50, old + (e.key === "ArrowUp" ? 6 : -6))));
            }}
        >
            <div className="cv-book" style={{ width: w, height: h, transform: `translate(-50%, -50%) rotateX(${-tilt}deg) rotateY(${turn}deg)` }}>
                {/* On the table, under it. */}
                <div className="cv-solid-shadow" style={{ width: w, height: d, left: 0, top: h - d / 2 }} />
                <Face side="front" canvas={faces?.front ?? null} style={face(0, { width: w, height: h, transform: `translateZ(${d / 2}px)` })} />
                <Face side="back" canvas={faces?.back ?? null} style={face(180, { width: w, height: h, transform: `rotateY(180deg) translateZ(${d / 2}px)` })} />
                <Face side="spine" canvas={faces?.spine ?? null} style={face(-90, { width: d, height: h, left: (w - d) / 2, transform: `rotateY(-90deg) translateZ(${w / 2}px)` })} />
                <div className="cv-face pages" style={face(90, { width: d - 1, height: h - 2, top: 1, left: (w - d + 1) / 2, transform: `rotateY(90deg) translateZ(${w / 2 - 1.5}px)` })} />
                {[90, -90].map((angle) => (
                    <div key={angle} className="cv-face pages flat" style={face(0, { width: w - 2, height: d - 1, left: 0, top: (h - d + 1) / 2, transform: `rotateX(${angle}deg) translateZ(${h / 2 - 1}px)` })} />
                ))}
            </div>
        </div>
    );
}
