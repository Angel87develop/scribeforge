/// The contents of the book with the page where each thing begins.

import { useEffect, useRef } from "react";
import type { BookPages } from "../../../shared/ipc";
import { t } from "../../../shared/i18n";
import { numberOf, partOfBook } from "../lib/places";

interface Props {
    book: BookPages;
    page: number;
    onGo: (page: number) => void;
}

export function BookContents({ book, page, onGo }: Props) {
    const here = partOfBook(book, page);
    const list = useRef<HTMLDivElement>(null);
    useEffect(() => {
        list.current?.querySelector('[aria-current="true"]')?.scrollIntoView({ block: "nearest" });
    }, [here]);

    const starts = book.starts.filter((s) => s.title);
    return (
        <aside className="rm-float bk-side">
            <h2>{t("Contents")}</h2>
            <div ref={list} className="bk-side-body">
                {starts.length === 0 && <p className="bk-hint">{t("The manuscript has no documents yet.")}</p>}
                {starts.map((s) => (
                    <button key={s.doc} type="button" className={`bk-start${s.chapter ? " chapter" : ""}`} aria-current={s === here} style={{ paddingLeft: 12 + (s.chapter ? s.level - 1 : s.level) * 10 }} onClick={() => onGo(s.page)}>
                        <span>{s.title}</span>
                        <small>{numberOf(book, s.page)}</small>
                    </button>
                ))}
            </div>
        </aside>
    );
}
