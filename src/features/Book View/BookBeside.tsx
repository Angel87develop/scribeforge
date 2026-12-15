/// The page that is being written, next to the text: it follows the caret and
/// is laid out again a moment after each change.

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { t } from "../../shared/i18n";
import { IconChevronRight, IconClose, IconOpenBook } from "../../shared/ui/Icons";
import type { TextPlace } from "../Editor/textPlace";
import { BookPage } from "./components/BookPage";
import { useBook, type BookDeps } from "./hooks/useBook";
import { numberOf, partOfBook } from "./lib/places";
import "./book-view.css";

interface Props extends BookDeps {
    onGo: (place: TextPlace) => void;
    /** Open the whole book. */
    onOpen: () => void;
    onClose: () => void;
}

export function BookBeside({ onGo, onOpen, onClose, ...deps }: Props) {
    const { pages: book, place, writing } = useBook(deps);
    /** A page that was turned to by hand, until the caret moves again. */
    const [turned, setTurned] = useState<{ page: number; place: TextPlace | null } | null>(null);
    const seen = useRef(0);

    const last = book ? book.pages.length - 1 : 0;
    const follows = !turned || turned.place !== place;
    const page = Math.min(follows ? (writing?.page ?? seen.current) : turned.page, last);
    useEffect(() => {
        seen.current = page;
    }, [page]);

    const body = useRef<HTMLDivElement>(null);
    const [room, setRoom] = useState({ w: 0, h: 0 });
    useLayoutEffect(() => {
        const el = body.current!;
        const watch = new ResizeObserver(() => setRoom({ w: el.clientWidth, h: el.clientHeight }));
        watch.observe(el);
        return () => watch.disconnect();
    }, []);
    const width = book ? Math.max(Math.min(room.w - 28, ((room.h - 28) * book.width) / book.height), 60) : 0;

    const turn = (by: number) => setTurned({ page: Math.min(Math.max(page + by, 0), last), place });
    const here = writing?.page === page;
    return (
        <aside className="bk-beside" data-paper="cream">
            <header>
                <button type="button" className="bk-mini" title={t("Open the whole book (F8)")} aria-label={t("Open the whole book (F8)")} onClick={onOpen}>
                    <IconOpenBook size={15} />
                </button>
                <span className="bk-where">{book && partOfBook(book, page, true)?.title}</span>
                <button type="button" className="bk-mini flip" title={t("Previous page")} aria-label={t("Previous page")} disabled={page <= 0} onClick={() => turn(-1)}>
                    <IconChevronRight size={14} />
                </button>
                <b>{book ? numberOf(book, page) : ""}</b>
                <button type="button" className="bk-mini" title={t("Next page")} aria-label={t("Next page")} disabled={page >= last} onClick={() => turn(1)}>
                    <IconChevronRight size={14} />
                </button>
                <button type="button" className="bk-mini" title={t("Close")} aria-label={t("Close")} onClick={onClose}>
                    <IconClose size={13} />
                </button>
            </header>
            <div ref={body} className="bk-beside-body">
                {book ? (
                    <div className={`bk-page ${book.facing && page % 2 ? "left" : "right"}`} style={{ width, height: (width * book.height) / book.width }}>
                        <BookPage book={book} page={page} writing={here ? writing.part : null} onPick={onGo} />
                        {here && <i className="bk-ribbon" />}
                    </div>
                ) : (
                    <p className="bk-waiting">{t("Laying out the pages…")}</p>
                )}
            </div>
            {book && place && !writing && <p className="bk-hint">{t("This text is not in the manuscript, so it is not in the book.")}</p>}
        </aside>
    );
}
