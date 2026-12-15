/// Every page of the book at once, two by two: where the chapters begin, how
/// long they are and what is blank.

import { useEffect, useRef, useState } from "react";
import type { BookPages } from "../../../shared/ipc";
import type { Writing } from "../hooks/useBook";
import { numberOf } from "../lib/places";
import { pagesOf, spreadCount, spreadOf } from "../lib/spreads";
import { BookPage } from "./BookPage";

interface Props {
    book: BookPages;
    /** The page that was being looked at. */
    page: number;
    writing: Writing | null;
    /** Width of a page, in pixels. */
    size: number;
    onOpen: (page: number) => void;
}

export function PageWall({ book, page, writing, size, onOpen }: Props) {
    const wall = useRef<HTMLDivElement>(null);
    /** The ones near the screen: only these are drawn. */
    const [near, setNear] = useState<ReadonlySet<number>>(new Set());
    const count = spreadCount(book.pages.length);

    useEffect(() => {
        const watch = new IntersectionObserver(
            (entries) =>
                setNear((old) => {
                    const next = new Set(old);
                    for (const e of entries) {
                        const spread = Number((e.target as HTMLElement).dataset.spread);
                        if (e.isIntersecting) next.add(spread);
                        else next.delete(spread);
                    }
                    return next;
                }),
            { root: wall.current, rootMargin: "500px 0px" },
        );
        wall.current?.querySelectorAll("[data-spread]").forEach((el) => watch.observe(el));
        return () => watch.disconnect();
    }, [count]);

    const opened = useRef(page);
    useEffect(() => {
        wall.current?.querySelector(`[data-spread="${spreadOf(opened.current)}"]`)?.scrollIntoView({ block: "center" });
    }, []);

    const height = (size * book.height) / book.width;
    return (
        <div ref={wall} className="bk-wall">
            {Array.from({ length: count }, (_, spread) => {
                const pair = pagesOf(spread, book.pages.length);
                if (pair[0] === null && pair[1] === null) return null;
                const chapter = book.starts.find((s) => s.chapter && s.title && pair.includes(s.page));
                return (
                    <figure key={spread} data-spread={spread} style={{ width: size * 2 }}>
                        <figcaption title={chapter?.title}>{chapter?.title}</figcaption>
                        <div className="bk-pair" style={{ height }}>
                            {pair.map((index, side) =>
                                index === null ? (
                                    <span key={side} />
                                ) : (
                                    <button key={side} type="button" className={index === page ? "current" : undefined} onClick={() => onOpen(index)}>
                                        {near.has(spread) && <BookPage book={book} page={index} writing={null} />}
                                        {writing?.page === index && <i className="bk-ribbon" />}
                                    </button>
                                ),
                            )}
                        </div>
                        <p>
                            {pair.map((index, side) => (
                                <span key={side}>{index === null ? "" : numberOf(book, index)}</span>
                            ))}
                        </p>
                    </figure>
                );
            })}
        </div>
    );
}
