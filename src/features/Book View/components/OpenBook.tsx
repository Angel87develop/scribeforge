/// The book open by two of its pages. Going from one opening to another turns
/// a leaf, with a page on each of its faces.

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import type { BookPages } from "../../../shared/ipc";
import { t } from "../../../shared/i18n";
import type { TextPlace } from "../../Editor/textPlace";
import type { Writing } from "../hooks/useBook";
import { pagesOf, spreadCount, type Side } from "../lib/spreads";
import { BookPage } from "./BookPage";

interface Props {
    book: BookPages;
    spread: number;
    /** 1 fits it in the room there is. */
    zoom: number;
    writing: Writing | null;
    onTurn: (by: number) => void;
    onPick: (place: TextPlace) => void;
}

/** Around the book, at the sides and over and under it. */
const ROOM = { x: 74, y: 26 };
/** The thickness of a leaf on the edges, and the most that they grow to. */
const LEAF = 0.09;
const EDGE = 15;

export function OpenBook({ book, spread, zoom, writing, onTurn, onPick }: Props) {
    const stage = useRef<HTMLDivElement>(null);
    const [room, setRoom] = useState({ w: 0, h: 0 });
    useLayoutEffect(() => {
        const el = stage.current!;
        const measure = () => setRoom({ w: el.clientWidth, h: el.clientHeight });
        const watch = new ResizeObserver(measure);
        watch.observe(el);
        measure();
        return () => watch.disconnect();
    }, []);

    // ---- Turning -----------------------------------------------------------

    const [turn, setTurn] = useState<{ from: number; to: number; n: number } | null>(null);
    const shown = useRef(spread);
    useLayoutEffect(() => {
        const from = shown.current;
        shown.current = spread;
        if (from === spread) return;
        const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        setTurn((old) => (still ? null : { from, to: spread, n: (old?.n ?? 0) + 1 }));
    }, [spread]);

    // The wheel turns the leaves, unless there is something to scroll.
    const turning = useRef(onTurn);
    turning.current = onTurn;
    useEffect(() => {
        const el = stage.current!;
        let gone = 0;
        let last = 0;
        const onWheel = (e: WheelEvent) => {
            if (e.ctrlKey || el.scrollHeight > el.clientHeight + 1) return;
            e.preventDefault();
            if (e.timeStamp - last > 260) gone = 0;
            last = e.timeStamp;
            gone += e.deltaY || e.deltaX;
            if (Math.abs(gone) < 60) return;
            turning.current(Math.sign(gone));
            gone = 0;
        };
        el.addEventListener("wheel", onWheel, { passive: false });
        return () => el.removeEventListener("wheel", onWheel);
    }, []);

    // ---- Drawing -----------------------------------------------------------

    const { width, height, pages } = book;
    const scale = Math.max(Math.min((room.w - ROOM.x * 2) / (width * 2), (room.h - ROOM.y * 2) / height), 0.1) * zoom;
    const count = spreadCount(pages.length);
    const page = (index: number | null, side: Side) => <Leaf key={side} book={book} index={index} side={side} writing={writing} onPick={onPick} />;

    const [left, right] = pagesOf(spread, pages.length);
    const ahead = turn && turn.to > turn.from;
    // Under the leaf that turns: the page that it uncovers, and the one that
    // it is going to cover.
    const before = turn && pagesOf(turn.from, pages.length);
    const under: [number | null, number | null] = before ? (ahead ? [before[0], right] : [left, before[1]]) : [left, right];
    const faces = before && (ahead ? { front: before[1], back: left } : { front: right, back: before[0] });

    return (
        <div ref={stage} className={`bk-stage${zoom > 1 ? " zoomed" : ""}`}>
            <div
                className="bk-open"
                style={{ width: width * 2 * scale, height: height * scale, "--left": `${Math.min(spread * 2 * LEAF, EDGE)}px`, "--right": `${Math.min((pages.length - spread * 2) * LEAF, EDGE)}px` } as CSSProperties}
            >
                {page(under[0], "left")}
                {page(under[1], "right")}
                {faces && (
                    <div key={turn.n} className={`bk-turning ${ahead ? "ahead" : "back"}`} onAnimationEnd={(e) => e.target === e.currentTarget && setTurn(null)}>
                        <div className="bk-face front">{page(faces.front, "right")}</div>
                        <div className="bk-face back">{page(faces.back, "left")}</div>
                    </div>
                )}
            </div>
            <button type="button" className="bk-turn left" title={t("Previous page")} aria-label={t("Previous page")} disabled={spread === 0} onClick={() => onTurn(-1)}>
                <Arrow />
            </button>
            <button type="button" className="bk-turn right" title={t("Next page")} aria-label={t("Next page")} disabled={spread >= count - 1} onClick={() => onTurn(1)}>
                <Arrow />
            </button>
        </div>
    );
}

function Arrow() {
    return (
        <svg width="14" height="26" viewBox="0 0 14 26" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M3 3l8 10-8 10" />
        </svg>
    );
}

interface LeafProps {
    book: BookPages;
    index: number | null;
    side: Side;
    writing: Writing | null;
    onPick: (place: TextPlace) => void;
}

function Leaf({ book, index, side, writing, onPick }: LeafProps) {
    if (index === null) return <div className={`bk-page ${side} none`} />;
    const here = writing?.page === index;
    return (
        <div className={`bk-page ${side}`} data-page={index}>
            <BookPage book={book} page={index} writing={here ? writing.part : null} onPick={onPick} />
            {here && <i className="bk-ribbon" title={t("You are writing here")} />}
        </div>
    );
}
