/// The cover of the book, whole: the front, the spine and the back on one
/// sheet, as the printer wants it. The spine is as wide as the pages that the
/// book has.
///
/// It covers the workspace while open, like the book and the maps. What is
/// drawn here is what goes to the printer (`lib/print.ts`), and its front is
/// the cover of the e-book (`lib/front.ts`).

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { api } from "../../shared/ipc";
import { t } from "../../shared/i18n";
import { IconClose, IconCutMarks, IconFit, IconMinus, IconPlus, IconRedo, IconUndo } from "../../shared/ui/Icons";
import { useFonts } from "../Compile/hooks/useFonts";
import { useNotice } from "../Relationship Map/hooks/useNotice";
import { useStored } from "../Relationship Map/hooks/useStored";
import { findDesign } from "../Scene Breaks/designs";
import { Segment } from "../World Map/components/controls";
import { pickPictures, readPicture } from "../World Map/lib/assets";
import { canvasToBlob } from "../World Map/lib/picture";
import { AddPanel } from "./components/AddPanel";
import { BackgroundPanel } from "./components/BackgroundPanel";
import { BookPanel } from "./components/BookPanel";
import { DesignList } from "./components/DesignList";
import { ExportMenu } from "./components/ExportMenu";
import { ItemPanel } from "./components/ItemPanel";
import { SolidBook } from "./components/SolidBook";
import { Stage } from "./components/Stage";
import type { PaintInfo } from "./engine/paint";
import { useCamera, type Sight } from "./hooks/useCamera";
import { useCover, type CoverDeps } from "./hooks/useCover";
import { useCoverKeys } from "./hooks/useCoverKeys";
import { withDesign, type Design } from "./lib/applyDesign";
import { standingBook } from "./lib/mockup";
import { changeItem, round, type Cover, type CoverItem, type Panel } from "./lib/model";
import { frontPicture, savePrintPdf } from "./lib/print";
import { printedPages, type Sheet } from "./lib/sheet";
import { measures, troublesOf } from "./lib/troubles";
import "../Relationship Map/relationship-map.css";
import "../World Map/world-map.css";
import "../Book View/book-view.css";
import "./cover.css";

interface Props extends CoverDeps {
    error: string | null;
    onSave: () => Promise<boolean>;
    onClose: () => void;
}

const TABS = [
    { id: "designs", name: "Designs" },
    { id: "ground", name: "Background" },
    { id: "add", name: "Add" },
] as const;

type Tab = (typeof TABS)[number]["id"];

const LOOK = { tab: "designs" as Tab, guides: true };

/** Longest side of a picture of the user: a whole sheet at 300 points. */
const PICTURE = 5000;
/** How the finished book is turned at first. */
const TURN = 30;

const ornament = (id: string) => t(findDesign(id).name);

export function CoverEditor({ error, onSave, onClose, ...deps }: Props) {
    const { project, readOnly, onError } = deps;
    const { cover, inside, sheet, pictures, change, undo, redo, canUndo, canRedo, store } = useCover(deps);
    const fonts = useFonts();
    const view = useCamera(sheet);
    const [look, setLook] = useStored("sf.cover.look", LOOK);
    const [solid, setSolid] = useState(false);
    const [turn, setTurn] = useState(TURN);
    const [picked, setPicked] = useState<string | null>(null);
    /** The text whose box has to take the keys. */
    const [writing, setWriting] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);
    const { notice, say } = useNotice(error);
    const root = useRef<HTMLDivElement>(null);
    useEffect(() => root.current?.focus(), []);

    const item = cover?.items.find((i) => i.id === picked && sheet?.panels[i.panel]) ?? null;
    const troubles = useMemo(() => (cover && sheet && inside ? troublesOf(cover, sheet, inside.names, pictures) : []), [cover, sheet, inside, pictures]);
    const editable = !readOnly;

    // ---- What is done to it ------------------------------------------------

    /** Asks for a picture and keeps it in the project. */
    const askPicture = useCallback(async () => {
        const [file] = await pickPictures(false);
        if (!file) return null;
        try {
            return await api.addTextImage((await readPicture(file, PICTURE)).url);
        } catch (e) {
            onError(t("That picture cannot be read: {error}", { error: String(e) }));
            return null;
        }
    }, [onError]);

    const choose = async (design: Design) => {
        if (!inside || readOnly) return;
        let next = withDesign(design, inside, fonts, cover);
        // The design with a photograph is nothing without one.
        if (next.ground.picture && !next.ground.picture.asset) {
            const asset = await askPicture();
            if (!asset) return;
            next = { ...next, ground: { ...next.ground, picture: { ...next.ground.picture, asset } } };
        }
        setPicked(null);
        change(next);
    };
    const add = (next: CoverItem) => {
        change((old) => ({ ...old, items: [...old.items, next] }));
        setPicked(next.id);
        setSolid(false);
        if (next.kind === "text") setWriting(next.id);
    };
    const copy = () => item && item.kind !== "barcode" && add({ ...item, id: crypto.randomUUID(), x: item.x + 4, y: item.y + 4, own: true, locked: false });
    const drop = () => {
        if (!item) return;
        change((old) => ({ ...old, items: old.items.filter((i) => i.id !== item.id) }));
        setPicked(null);
    };
    const order = (to: "front" | "back") =>
        item &&
        change((old) => {
            const rest = old.items.filter((i) => i.id !== item.id);
            return { ...old, items: to === "front" ? [...rest, item] : [item, ...rest] };
        });
    const nudge = (x: number, y: number) => item && !item.locked && change((old) => changeItem(old, item.id, { x: round(item.x + x), y: round(item.y + y) }), `${item.id} nudge`);

    // ---- Where it goes -----------------------------------------------------

    const save = async () => {
        await store();
        if (await onSave()) say(t("Project saved"));
    };
    const exporting = async (run: (cover: Cover, sheet: Sheet, info: Pick<PaintInfo, "book" | "pictures">) => Promise<string | null>) => {
        if (!cover || !sheet || !inside) return;
        setBusy(true);
        // For the button to say so before the work begins.
        await new Promise((resolve) => setTimeout(resolve, 60));
        try {
            const path = await run(cover, sheet, { book: inside.names, pictures });
            if (path) say(t("Saved to {path}", { path }));
        } catch (e) {
            onError(String(e));
        }
        setBusy(false);
    };
    const name = inside?.names.title || project.name;

    useCoverKeys({
        onNudge: (x, y) => editable && nudge(x, y),
        onDelete: () => editable && drop(),
        onCopy: () => editable && copy(),
        onUndo: undo,
        onRedo: redo,
        onZoom: view.zoom,
        onFit: () => view.see("sheet"),
        onSave: () => void save(),
        onWrite: () => setWriting(picked),
        onLeave: () => {
            if (picked) setPicked(null);
            return !!picked;
        },
        onClose,
    });

    const button = (title: string, icon: ReactNode, onClick: () => void, state: { on?: boolean; off?: boolean } = {}) => (
        <button type="button" className={`rm-button${state.on ? " active" : ""}`} title={title} aria-label={title} aria-pressed={state.on} disabled={state.off} onClick={onClick}>
            {icon}
        </button>
    );

    const about = cover && sheet && inside && measures(sheet, printedPages(cover, inside.pages));
    return (
        <div ref={root} tabIndex={-1} className="rm-root wm-root bk-root cv-root">
            <header className="bk-top">
                <button type="button" className="rm-float rm-back" title={t("Back to the text (F9)")} onClick={onClose}>
                    <IconClose size={13} /> {t("Close cover")}
                </button>
                <div className="rm-float rm-title">
                    <h1>{name}</h1>
                    {about && (
                        <p>
                            {about.pages}
                            <span>·</span>
                            {about.spine}
                        </p>
                    )}
                </div>
                {inside ? (
                    <div className="rm-float rm-buttons">
                        {button(t("Undo (Ctrl+Z)"), <IconUndo size={16} />, undo, { off: !canUndo || readOnly })}
                        {button(t("Redo (Ctrl+Y)"), <IconRedo size={16} />, redo, { off: !canRedo || readOnly })}
                        <i className="rm-sep" />
                        {button(t("Where it is cut and folded"), <IconCutMarks size={16} />, () => setLook({ guides: !look.guides }), { on: look.guides, off: !cover })}
                        <i className="rm-sep" />
                        <ExportMenu
                            busy={busy}
                            off={!cover}
                            onPrint={() => void exporting((cover, sheet, info) => savePrintPdf(cover, sheet, info))}
                            onFront={() => void exporting(async (cover, sheet, info) => api.exportWorldMap(await frontPicture(cover, sheet, info, 2560, 0.92), name, "image/jpeg"))}
                            onBook={() =>
                                void exporting(async (cover, sheet, info) => {
                                    const blob = await canvasToBlob(standingBook(cover, sheet, info, turn), "image/png");
                                    return api.exportWorldMap(new Uint8Array(await blob.arrayBuffer()), name, "image/png");
                                })
                            }
                        />
                    </div>
                ) : (
                    <span />
                )}
            </header>

            {!inside ? (
                <p className="bk-waiting">{t("Laying out the pages…")}</p>
            ) : !cover || !sheet ? (
                <main className="cv-start">
                    <h2>{t("Choose how the cover begins")}</h2>
                    <p>{t("Everything can be changed afterwards: the drawing, the colours, the letters and their places. The title and the author are the ones of the book.")}</p>
                    <fieldset disabled={readOnly}>
                        <DesignList page={inside} names={inside.names} fonts={fonts} onChoose={(design) => void choose(design)} />
                    </fieldset>
                </main>
            ) : (
                <div className="bk-body">
                    <aside className="rm-float bk-side cv-left">
                        <Segment label={t("Panel")} value={look.tab} options={TABS.map(({ id, name }) => ({ id, name: t(name) }))} onChange={(tab) => setLook({ tab })} />
                        <fieldset key={look.tab} className="bk-side-body" disabled={readOnly}>
                            {look.tab === "designs" && <DesignList page={inside} names={inside.names} fonts={fonts} value={cover.design} onChoose={(design) => void choose(design)} />}
                            {look.tab === "ground" && <BackgroundPanel cover={cover} onChange={change} onPicture={askPicture} onError={onError} />}
                            {look.tab === "add" && <AddPanel cover={cover} sheet={sheet} fonts={fonts} panel={item?.panel ?? seen(view.sight)} onAdd={add} onPicture={askPicture} />}
                        </fieldset>
                    </aside>
                    <main className="cv-main">
                        {solid ? (
                            <SolidBook cover={cover} sheet={sheet} names={inside.names} pictures={pictures} turn={turn} onTurn={setTurn} />
                        ) : (
                            <Stage
                                cover={cover}
                                sheet={sheet}
                                names={inside.names}
                                pictures={pictures}
                                view={view}
                                guides={look.guides}
                                picked={item?.id ?? null}
                                editable={editable}
                                onPick={setPicked}
                                onChange={change}
                                onWrite={() => setWriting(picked)}
                            />
                        )}
                        <footer className="cv-foot">
                            <Sights
                                cover={cover}
                                value={solid ? "solid" : view.sight}
                                onChange={(next) => {
                                    setSolid(next === "solid");
                                    if (next !== "solid") view.see(next);
                                }}
                            />
                            <div className="rm-float wm-zoom" hidden={solid}>
                                {button(t("Smaller (Ctrl+-)"), <IconMinus size={14} />, () => view.zoom(0.8))}
                                <output>{Math.round((view.camera.k * 100 * 25.4) / 96)} %</output>
                                {button(t("Bigger (Ctrl++)"), <IconPlus size={14} />, () => view.zoom(1.25))}
                                {button(t("See the whole sheet (Ctrl+0)"), <IconFit size={15} />, () => view.see("sheet"))}
                            </div>
                        </footer>
                    </main>
                    <aside className="rm-float bk-side cv-right">
                        <fieldset key={item?.id ?? "sheet"} className="bk-side-body" disabled={readOnly}>
                            {item ? (
                                <ItemPanel
                                    item={item}
                                    cover={cover}
                                    sheet={sheet}
                                    names={inside.names}
                                    fonts={fonts}
                                    troubles={troubles.filter((x) => x.item === item.id)}
                                    writing={writing === item.id}
                                    onWriting={() => setWriting(null)}
                                    onChange={change}
                                    onOrder={order}
                                    onCopy={copy}
                                    onDelete={drop}
                                    ornament={ornament}
                                />
                            ) : (
                                <BookPanel cover={cover} sheet={sheet} inside={inside} troubles={troubles} onChange={change} onPick={setPicked} ornament={ornament} />
                            )}
                        </fieldset>
                    </aside>
                </div>
            )}
            {notice && (
                <div className="rm-float rm-notice" role="status">
                    {notice}
                </div>
            )}
        </div>
    );
}

/** Where something new goes. */
const seen = (sight: Sight | null): Panel => (sight && sight !== "sheet" ? sight : "front");

type AnySight = Sight | "solid";

function Sights({ cover, value, onChange }: { cover: Cover; value: AnySight | null; onChange: (sight: AnySight) => void }) {
    const sights: { id: AnySight; name: string }[] = [
        { id: "sheet", name: t("Sheet of the cover") },
        { id: "front", name: t("Front") },
        { id: "spine", name: t("Spine") },
        { id: "back", name: t("Back") },
        ...(cover.flaps > 0 ? ([{ id: "flapFront", name: t("Front flap") }, { id: "flapBack", name: t("Back flap") }] as const) : []),
        { id: "solid", name: t("Finished book") },
    ];
    return (
        <div className="rm-float cv-sights">
            <Segment label={t("What is seen")} value={value ?? ("" as AnySight)} options={sights} onChange={onChange} />
        </div>
    );
}
