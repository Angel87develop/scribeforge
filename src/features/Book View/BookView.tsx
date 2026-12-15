/// The book as it would be printed now: open by two of its pages, or all of
/// them at once. The pages come from the same layout that writes the PDF, so
/// what is here is what the printer gets.
///
/// It covers the workspace while open, like the maps. A paragraph that is
/// picked is opened in the editor. `BookBeside` shows the same pages next to
/// the text, following what is written.

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { api } from "../../shared/ipc";
import { t, tn } from "../../shared/i18n";
import { IconCards, IconClose, IconCover, IconExport, IconList, IconMinus, IconOpenBook, IconPanelRight, IconPen, IconPlus, IconSliders } from "../../shared/ui/Icons";
import type { TextPlace } from "../Editor/textPlace";
import { useNotice } from "../Relationship Map/hooks/useNotice";
import { useStored } from "../Relationship Map/hooks/useStored";
import { BookContents } from "./components/BookContents";
import { DesignPanel } from "./components/DesignPanel";
import { OpenBook } from "./components/OpenBook";
import { PageWall } from "./components/PageWall";
import { useBook, type BookDeps } from "./hooks/useBook";
import { useKeptPage } from "./hooks/useKeptPage";
import { useBookKeyboard } from "./hooks/useBookKeyboard";
import { numberOf, pageNumbered, partOfBook } from "./lib/places";
import { pagesOf, spreadCount, spreadOf } from "./lib/spreads";
import "../Relationship Map/relationship-map.css";
import "./book-view.css";

interface Props extends BookDeps {
    project: { project_id: string; name: string; author: string | null };
    readOnly: boolean;
    error: string | null;
    onSave: () => Promise<boolean>;
    /** Go to a place of the text, which closes the view. */
    onGo: (place: TextPlace) => void;
    /** Leave only the page that is being written, next to the text. */
    onBeside: () => void;
    /** Go to its cover. */
    onCover: () => void;
    onClose: () => void;
}

const LOOK = { all: false, contents: true, design: false, paper: "cream" as "cream" | "white", size: 120 };
const ZOOMS = [1, 1.25, 1.5, 2, 2.5, 3];
/** Width of a page among all of them. */
const SIZES = [64, 90, 120, 160, 220];

export function BookView({ project, readOnly, error, onSave, onGo, onBeside, onCover, onClose, ...deps }: Props) {
    const { design, pages: book, writing, change, setSettings, store } = useBook(deps);
    const [look, setLook] = useStored("sf.book.look", LOOK);
    const [zoom, setZoom] = useState(1);
    const { page, setPage } = useKeptPage(book);
    const [busy, setBusy] = useState(false);
    const { notice, say } = useNotice(error);
    const root = useRef<HTMLDivElement>(null);
    useEffect(() => root.current?.focus(), []);

    // It opens by the page that is being written.
    useEffect(() => {
        if (book && page === null) setPage(writing?.page ?? 0);
    }, [book, page, writing]);

    const last = book ? book.pages.length - 1 : 0;
    const at = Math.min(page ?? 0, last);
    const spread = spreadOf(at);
    const go = useCallback((to: number) => setPage(to), []);
    const turn = useCallback(
        (by: number) =>
            setPage((old) => {
                const next = spreadOf(Math.min(old ?? 0, last)) + by;
                if (next < 0 || next >= spreadCount(last + 1)) return old;
                const [left, right] = pagesOf(next, last + 1);
                return left ?? right ?? old;
            }),
        [last],
    );
    const nextOf = (list: number[], now: number, by: number) => list[Math.min(Math.max(list.indexOf(now) + by, 0), list.length - 1)];
    const changeZoom = (by: number) => (look.all ? setLook({ size: nextOf(SIZES, look.size, by) }) : setZoom(nextOf(ZOOMS, zoom, by)));

    const exportPdf = async () => {
        if (!design) return;
        setBusy(true);
        try {
            await store();
            const path = await api.compileProject({ format: "pdf", settings: design.settings, include: [], title: design.title || null, author: design.author || null });
            if (path) say(t("Saved to {path}", { path }));
        } catch (e) {
            deps.onError(String(e));
        }
        setBusy(false);
    };
    const save = async () => {
        await store();
        if (await onSave()) say(t("Project saved"));
    };

    useBookKeyboard({
        onTurn: (by) => !look.all && turn(by),
        onFirst: () => go(0),
        onLast: () => go(last),
        onZoom: changeZoom,
        onFit: () => (look.all ? setLook({ size: LOOK.size }) : setZoom(1)),
        onSave: () => void save(),
        onClose,
    });

    const button = (title: string, icon: ReactNode, onClick: () => void, state: { on?: boolean; off?: boolean } = {}) => (
        <button type="button" className={`rm-button${state.on ? " active" : ""}`} title={title} aria-label={title} aria-pressed={state.on} disabled={state.off} onClick={onClick}>
            {icon}
        </button>
    );

    return (
        <div ref={root} tabIndex={-1} className="rm-root bk-root" data-paper={look.paper}>
            <header className="bk-top">
                <button type="button" className="rm-float rm-back" title={t("Back to the text (F8)")} onClick={onClose}>
                    <IconClose size={13} /> {t("Close book")}
                </button>
                <div className="rm-float rm-title">
                    <h1>{design?.title || project.name}</h1>
                    {book && (
                        <p>
                            {tn(book.pages.length, "{n} page", "{n} pages")}
                            <span>·</span>
                            {tn(book.words, "{n} word", "{n} words")}
                        </p>
                    )}
                </div>
                <div className="rm-float rm-buttons">
                    {button(t("Contents"), <IconList size={16} />, () => setLook({ contents: !look.contents }), { on: look.contents })}
                    {button(t("Design"), <IconSliders size={16} />, () => setLook({ design: !look.design }), { on: look.design })}
                    <i className="rm-sep" />
                    {button(t("Open book"), <IconOpenBook size={16} />, () => setLook({ all: false }), { on: !look.all })}
                    {button(t("All the pages"), <IconCards size={16} />, () => setLook({ all: true }), { on: look.all })}
                    <i className="rm-sep" />
                    <button
                        type="button"
                        className="rm-button"
                        title={look.paper === "cream" ? t("See it on white paper") : t("See it on cream paper")}
                        aria-label={look.paper === "cream" ? t("See it on white paper") : t("See it on cream paper")}
                        onClick={() => setLook({ paper: look.paper === "cream" ? "white" : "cream" })}
                    >
                        <i className="bk-paper-dot" />
                    </button>
                    {button(t("Keep the page next to the text (Shift+F8)"), <IconPanelRight size={16} />, onBeside)}
                    {button(t("Cover of the book (F9)"), <IconCover size={16} />, onCover)}
                    <button type="button" className="rm-button text" disabled={!design || busy} onClick={() => void exportPdf()}>
                        <IconExport size={15} /> {busy ? t("Saving…") : t("Save as PDF…")}
                    </button>
                </div>
            </header>

            <div className="bk-body">
                {look.contents && book && <BookContents book={book} page={at} onGo={go} />}
                <main className="bk-main">
                    {!book ? (
                        <p className="bk-waiting">{t("Laying out the pages…")}</p>
                    ) : look.all ? (
                        <PageWall
                            book={book}
                            page={at}
                            writing={writing}
                            size={look.size}
                            onOpen={(to) => {
                                setPage(to);
                                setLook({ all: false });
                            }}
                        />
                    ) : (
                        <OpenBook book={book} spread={spread} zoom={zoom} writing={writing} onTurn={turn} onPick={onGo} />
                    )}
                    {book && (
                        <footer className="rm-float bk-bar">
                            {button(t("Smaller"), <IconMinus size={15} />, () => changeZoom(-1), { off: look.all ? look.size === SIZES[0] : zoom === 1 })}
                            {button(t("Bigger"), <IconPlus size={15} />, () => changeZoom(1), { off: look.all ? look.size === SIZES[SIZES.length - 1] : zoom === ZOOMS[ZOOMS.length - 1] })}
                            <i className="rm-sep" />
                            <PageNumber key={at} value={numberOf(book, at)} onGo={(n) => go(pageNumbered(book, n) ?? at)} />
                            <input type="range" min={0} max={spreadCount(book.pages.length) - 1} value={spread} aria-label={t("Page")} onChange={(e) => go(Math.min(Number(e.target.value) * 2, last))} />
                            <span className="bk-where">{partOfBook(book, at, true)?.title}</span>
                            <i className="rm-sep" />
                            {button(t("Go to the page you are writing"), <IconPen size={15} />, () => writing && go(writing.page), { off: !writing })}
                        </footer>
                    )}
                </main>
                {look.design && design && <DesignPanel book={design} project={project} editable={!readOnly} onSettings={setSettings} onChange={change} onError={deps.onError} />}
            </div>
            {notice && (
                <div className="rm-float rm-notice" role="status">
                    {notice}
                </div>
            )}
        </div>
    );
}

/** The number of the page, which can be written to go to another one. */
function PageNumber({ value, onGo }: { value: string; onGo: (number: number) => void }) {
    const [text, setText] = useState(value);
    return (
        <form
            className="bk-number"
            onSubmit={(e) => {
                e.preventDefault();
                const n = parseInt(text, 10);
                if (Number.isFinite(n)) onGo(n);
                (document.activeElement as HTMLElement | null)?.blur();
            }}
        >
            <label>
                {t("Page")}
                <input type="text" inputMode="numeric" value={text} onFocus={(e) => e.target.select()} onChange={(e) => setText(e.target.value)} onBlur={() => setText(value)} />
            </label>
        </form>
    );
}
