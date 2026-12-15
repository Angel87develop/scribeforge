/// A map of the story: cards on an endless sheet, joined by lines that say what
/// is between them, with notes, pictures, quotes and drawings around. The cards
/// are the characters (`RelationshipMap.tsx`), the places
/// (`../Places/PlaceMap.tsx`) or other sheets (`../Sheets/SheetMap.tsx`); what
/// is different in each is in `lib/subjects.ts`.
///
/// It covers the workspace while open. This file holds what is selected and
/// turns what the user does into changes of the data (`lib/changes.ts`); the
/// pointer is followed in `hooks/useGestures.ts` and what is drawn is worked
/// out in `hooks/useScene.ts`.

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type MutableRefObject, type ReactNode } from "react";
import { api, type CurrentProjectDto, type DocumentMetaDto, type MapItem, type RelationshipMapDto } from "../../shared/ipc";
import { t } from "../../shared/i18n";
import { IconSliders } from "../../shared/ui/Icons";
import { Contents } from "./components/Contents";
import { DetailsPanel } from "./components/DetailsPanel";
import { EmptyMap } from "./components/EmptyMap";
import { ItemBar } from "./components/ItemBar";
import { Popover } from "./components/Popover";
import { SidePanel, type SideTab } from "./components/SidePanel";
import { Tools, type Pen } from "./components/Tools";
import { TopBar } from "./components/TopBar";
import { ViewMenu } from "./components/ViewMenu";
import { Minimap, ZoomBar } from "./components/ZoomBar";
import { useAdding } from "./hooks/useAdding";
import { useArranging } from "./hooks/useArranging";
import { useGestures, type Tool } from "./hooks/useGestures";
import { useMapData } from "./hooks/useMapData";
import { useMapKeyboard } from "./hooks/useMapKeyboard";
import { useNotice } from "./hooks/useNotice";
import { litBy, useScene, type Filters, type Live } from "./hooks/useScene";
import { useStored } from "./hooks/useStored";
import { useView, type Insets } from "./hooks/useView";
import { findBackground, gridStep } from "./lib/backgrounds";
import * as edit from "./lib/changes";
import { drawMap } from "./lib/exportMap";
import { around, boxBetween, CARD, grow, middleOf, strokePath } from "./lib/geometry";
import { strokeItem } from "./lib/items";
import { findDetails } from "./lib/selected";
import { SubjectContext, type Card, type Subject } from "./lib/subjects";
import "./relationship-map.css";

/** What the workspace gives to any map. */
export interface MapProps {
    project: CurrentProjectDto;
    binder: DocumentMetaDto[];
    /** The card to show first. */
    focus: string | null;
    readOnly: boolean;
    /** Bumped when the project is replaced by another version. */
    reloadToken: number;
    /** Where to leave the function that saves what is pending. */
    flushRef: MutableRefObject<(() => Promise<void>) | null>;
    /** The last problem of the workspace, whose status bar is covered. */
    error: string | null;
    /** The map was stored in the open project. */
    onChanged: () => void;
    /** Write the project to its file. True when it was written. */
    onSave: () => Promise<boolean>;
    /** `sheets`: relationships changed, so the open sheets are out of date.
     *  `open`: a document to show next. */
    onClose: (sheets: boolean, open?: string) => void;
    onError: (message: string) => void;
}

interface Props extends MapProps {
    subject: Subject;
    /** Null until loaded. */
    cards: Card[] | null;
    /** True when the card was added. `kind` is one of `kinds`. */
    onAddCard: (name: string, kind?: string) => Promise<boolean>;
    /** To choose from when a card is added, where there are several kinds. */
    kinds?: { id: string; name: string }[];
    /** The part of a character in the story, or the type of a place. */
    onTag: (id: string, tag: string) => void;
    /** The dialog to change the name, the colour or the picture of a card. */
    profile: (id: string, onOpenSheet: () => void, onClose: () => void) => ReactNode;
}

const NOBODY: ReadonlySet<string> = new Set();
const STILL: Live = {};
const FILTERS: Filters = { hiddenKinds: [], labels: true, everybody: true, board: true };
const PANEL = { open: true, tab: "cast" as SideTab, minimap: true };
const PEN: Pen = { color: "", size: 4 };
const DOUBLE_CLICK_MS = 320;
/** Room that the panel on the right takes. */
const DETAILS_WIDTH = 308;
/** Kinds that are written in as soon as they are added. */
const WRITTEN: ReadonlySet<string> = new Set(["note", "text", "quote", "tasks", "shape", "palette"]);

const same = (a: ReadonlySet<string>, b: ReadonlySet<string>) => a.size === b.size && [...a].every((id) => b.has(id));

export function StoryMap(props: Props) {
    const { project, binder, focus, readOnly, reloadToken, flushRef, error, onChanged, onSave, onClose, onError } = props;
    const { subject, cards, onAddCard, onTag } = props;
    const { words } = subject;
    const memory = `${subject.memory}${project.project_id}`;
    const canvas = useRef<HTMLDivElement>(null);
    const world = useRef<HTMLDivElement>(null);
    const search = useRef<HTMLInputElement>(null);

    const { data, current, change, settle, undo, redo, canUndo, canRedo, flush } = useMapData({
        about: subject.about,
        readOnly,
        reloadToken,
        onSaved: onChanged,
        onError,
    });
    const { view, remembered, control } = useView(canvas, `sf.map.view.${memory}`);
    const [filters, setFilters] = useStored<Filters>(`sf.map.filters.${memory}`, FILTERS);
    const [panel, setPanel] = useStored("sf.map.panel", PANEL);
    const [pen, setPen] = useStored<Pen>("sf.map.pen", PEN);
    const [lock, setLock] = useStored(`sf.map.lock.${memory}`, { on: false });
    const locked = readOnly || lock.on;

    const [tool, setTool] = useState<Tool>("hand");
    /** The hand, for as long as the space bar is down. */
    const [grabbing, setGrabbing] = useState(false);
    const [picked, setSelection] = useState<ReadonlySet<string>>(NOBODY);
    const [editing, setEditing] = useState<string | null>(null);
    const [hovered, setHovered] = useState<string | null>(null);
    /** A card whose name, colour or picture is being changed. */
    const [profile, setProfile] = useState<string | null>(null);
    const { notice, say } = useNotice(error);
    const [size, setSize] = useState({ w: 0, h: 0 });

    // ---- What there is -----------------------------------------------------

    const selection = useMemo(() => {
        if (!data) return NOBODY;
        const { map, relationships } = data;
        const there = new Set(
            [...picked].filter(
                (id) =>
                    (map.characters[id] && !map.characters[id].hidden) ||
                    [...map.items, ...map.arrows, ...relationships].some((x) => x.id === id),
            ),
        );
        return there.size === picked.size ? picked : there;
    }, [picked, data]);
    const one = selection.size === 1 ? [...selection][0] : null;

    const select = useCallback((ids: ReadonlySet<string>) => {
        setSelection((old) => (same(old, ids) ? old : ids));
    }, []);
    const selectOne = useCallback((id: string | null) => select(id ? edit.only(id) : NOBODY), [select]);

    const details = findDetails(data, cards, one);
    const card = details?.kind === "card" ? details.card : undefined;

    /** What the panels cover. */
    const insets = useMemo<Insets>(
        () => ({ left: panel.open ? 264 : 12, right: details ? DETAILS_WIDTH : 12, top: 70, bottom: 84 }),
        [panel.open, !!details], // eslint-disable-line react-hooks/exhaustive-deps
    );
    const covered = useRef(insets);
    covered.current = insets;

    const [live, setLive] = useState<Live>(STILL);
    const scene = useScene(data, cards, filters, live);
    const { panning, onPointerDown } = useGestures({
        canvas,
        view: control,
        tool: grabbing ? "hand" : tool,
        scene,
        setLive,
        selection,
        locked,
        onSelect: (ids) => {
            setEditing(null);
            select(ids);
        },
        onMove: (ids, dx, dy) => change(edit.moveBy(ids, dx, dy)),
        onResize: (id, box) => change(edit.resize(id, box)),
        onBend: (id, bend) => change(edit.bend(id, bend)),
        onJoin: (a, b) => b && join(a, b),
        onDraw: (points) => change(edit.addItems([strokeItem(points, pen.color, pen.size)])),
        onErase: (ids) => change(edit.remove(ids)),
    });
    const still = Object.keys(live).length === 0 && !panning;
    const lit = useMemo(() => (still ? litBy(scene, hovered) : null), [scene, hovered, still]);

    // ---- Opening, closing and messages ---------------------------------------

    useEffect(() => {
        flushRef.current = flush;
        return () => {
            flushRef.current = null;
        };
    }, [flush, flushRef]);

    /** The relationships that the sheets behind the map show. */
    const opened = useRef<RelationshipMapDto["relationships"] | null>(null);
    if (data && !opened.current) opened.current = data.relationships;
    const close = async (open?: string) => {
        await flush();
        onClose(current.current?.relationships !== (opened.current ?? undefined), open);
    };

    async function save() {
        await flush();
        if (await onSave()) say(t("Project saved"));
    }

    useLayoutEffect(() => {
        const el = canvas.current;
        if (!el) return;
        el.focus();
        const measure = () => setSize({ w: el.clientWidth, h: el.clientHeight });
        const watch = new ResizeObserver(measure);
        watch.observe(el);
        measure();
        return () => watch.disconnect();
    }, []);

    // ---- Adding things -------------------------------------------------------

    const add = (items: MapItem[], write?: string) => {
        change(edit.addItems(items));
        select(new Set(items.map((i) => i.id)));
        setTool((now) => (now === "draw" || now === "erase" ? "hand" : now));
        if (write) setEditing(write);
    };
    const { pointAt, addNew, addNote, addImages, addDocument } = useAdding({
        canvas,
        control,
        covered,
        current,
        locked,
        onAdd: add,
        onProblem: say,
    });

    function join(a: string, b: string) {
        const both = data!.map.characters[a] && data!.map.characters[b];
        const made = both ? edit.newRelationship(a, b) : edit.newArrow(a, b);
        change(both ? edit.addRelationship(made as ReturnType<typeof edit.newRelationship>) : edit.addArrow(made as ReturnType<typeof edit.newArrow>));
        selectOne(made.id);
    }

    function duplicate() {
        const made = edit.copies(data!.map, selection, { x: 24, y: 24 });
        if (made.items.length === 0) return;
        change(edit.addCopies(made));
        select(new Set(made.items.map((i) => i.id)));
    }

    const remove = () => {
        if (selection.size) change(edit.remove(selection));
        selectOne(null);
    };

    // ---- Changing what there is ----------------------------------------------

    const patchItem = useCallback(
        (id: string, patch: Partial<MapItem>) => change(edit.patchItem(id, patch), `${id}.${Object.keys(patch).join()}`),
        [change],
    );
    const setHeight = useCallback((id: string, height: number) => settle(edit.patchItem(id, { height })), [settle]);

    const stopEditing = useCallback(() => setEditing(null), []);
    // A text left without letters could not be seen.
    const wrote = useRef<string | null>(null);
    useEffect(() => {
        const last = wrote.current;
        wrote.current = editing;
        if (!last || last === editing) return;
        const item = current.current?.map.items.find((i) => i.id === last);
        if (item?.kind === "text" && !item.text.trim()) change(edit.remove(edit.only(last)));
    }, [editing, change, current]);

    const openDocument = useRef(close);
    openDocument.current = close;
    const onOpenDocument = useCallback((id: string) => void openDocument.current(id), []);

    async function exportPicture() {
        const area = around([...scene.boxes.values(), ...scene.links.map((l) => boxBetween(l.label, l.label))]);
        if (!area || !world.current) return;
        try {
            say(t("Drawing the map…"));
            const picture = await drawMap(world.current, grow(area, 60), background);
            const path = await api.exportRelationshipMap(picture, `${project.name} - ${t(words.title)}`);
            say(path ? t("Saved to {path}", { path }) : null);
        } catch (e) {
            say(t("The map could not be drawn."));
            onError(String(e));
        }
    }

    const goTo = useCallback(
        (id: string) => {
            const all = current.current;
            const place = all?.map.characters[id];
            const item = all?.map.items.find((i) => i.id === id);
            if (place) control.goTo(middleOf({ ...place, ...CARD }), { ...covered.current, right: DETAILS_WIDTH });
            else if (item) control.goTo(middleOf({ x: item.x, y: item.y, w: item.width, h: item.height }), covered.current, 0.6);
            selectOne(id);
        },
        [control, current, selectOne],
    );

    const reorder = useArranging({
        canvas,
        control,
        remembered,
        covered,
        size,
        data,
        cards,
        scene,
        focus,
        onFocus: goTo,
        change,
        settle,
        setLive,
    });

    // A card picked with the mouse is not left under the panel that opens. It
    // waits for a second click, which would miss a card that moves.
    useEffect(() => {
        if (!card) return;
        const { id } = card;
        const timer = window.setTimeout(() => {
            const place = current.current?.map.characters[id];
            if (place) control.reveal({ ...place, ...CARD }, { ...covered.current, top: 60, left: covered.current.left - 20 });
        }, DOUBLE_CLICK_MS);
        const stay = () => window.clearTimeout(timer);
        window.addEventListener("pointerdown", stay, true);
        return () => {
            stay();
            window.removeEventListener("pointerdown", stay, true);
        };
    }, [card?.id]); // eslint-disable-line react-hooks/exhaustive-deps

    const focusSearch = () => {
        setPanel({ open: true });
        window.setTimeout(() => {
            search.current?.focus();
            search.current?.select();
        });
    };

    const focusNewCard = () => {
        setPanel({ open: true, tab: "cast" });
        window.setTimeout(() => document.querySelector<HTMLInputElement>(".rm-add input")?.focus());
    };

    useMapKeyboard({
        canvas,
        project: project.project_id,
        closeKey: subject.closeKey,
        data,
        selection,
        editing: editing !== null,
        locked,
        pointAt,
        onSave: () => void save(),
        onFind: focusSearch,
        onUndo: undo,
        onRedo: redo,
        onTool: setTool,
        onGrab: setGrabbing,
        onNew: addNew,
        onDuplicate: duplicate,
        onDelete: remove,
        onSelect: select,
        onAll: () => select(new Set(scene.boxes.keys())),
        onNudge: (dx, dy) => change(edit.moveBy(selection, dx, dy), "nudge"),
        onZoom: (factor) => control.zoomAt(control.center(insets), factor, true),
        onFit: () => fitAll(),
        onPaste: (made) => {
            change(edit.addCopies(made));
            select(new Set(made.items.map((i) => i.id)));
        },
        onPasteText: addNote,
        onImages: (files) => void addImages(files),
        onEscape: () => {
            if (selection.size) selectOne(null);
            else setTool("hand");
        },
        onClose: () => void close(),
    });

    const fitAll = () => control.fit(around(scene.boxes.values()), insets);

    function onDoubleClick(e: React.MouseEvent) {
        const target = e.target as Element;
        if (locked || tool === "draw" || tool === "erase" || target.closest("button, input, textarea, [data-join], [data-size]")) return;
        const id = target.closest<HTMLElement>("[data-node]")?.dataset.node;
        if (!id && !target.closest("[data-link]")) return addNew("note", undefined, { x: e.clientX, y: e.clientY });
        const item = data?.map.items.find((i) => i.id === id);
        if (item && WRITTEN.has(item.kind)) {
            selectOne(item.id);
            setEditing(item.id);
        } else if (item?.kind === "document") onOpenDocument(item.document);
        else if (id && cards?.some((c) => c.id === id)) setProfile(id);
    }

    // ---- Drawing -------------------------------------------------------------

    const background = findBackground(data?.map.background);
    const documents = useMemo(() => new Map(binder.map((d) => [d.id, d])), [binder]);
    const { marquee, stroke } = live;

    // Things selected without any card: the bar goes over them.
    const chosen = scene.items.filter((i) => selection.has(i.id));
    const bar = !locked && still && chosen.length > 0 && chosen.length === selection.size;
    const barBox = bar ? around(chosen.map((i) => scene.boxes.get(i.id)!))! : null;
    const edited = cards?.some((c) => c.id === profile) ? profile : null;

    return (
        <SubjectContext.Provider value={subject}>
            <div
                className="rm-root"
                data-ground={background}
                // The buttons do not take the focus from what is being written.
                onMouseDown={(e) => {
                    const target = e.target as Element;
                    if (target.closest(".rm-float") && !target.closest("input, textarea, select")) e.preventDefault();
                }}
            >
                <div
                    ref={canvas}
                    tabIndex={-1}
                    className={`rm-canvas rm-ground tool-${grabbing || locked ? "hand" : tool}${panning ? " panning" : ""}${locked ? " locked" : ""}`}
                    data-ground={background}
                    style={{ "--x": `${view.x}px`, "--y": `${view.y}px`, "--step": `${gridStep(view.zoom)}px` } as React.CSSProperties}
                    onPointerDown={onPointerDown}
                    onDoubleClick={onDoubleClick}
                    onPointerOver={(e) => {
                        if (e.buttons) return;
                        const el = (e.target as Element).closest<HTMLElement | SVGElement>("[data-node], [data-link]");
                        setHovered(el?.dataset.node ?? el?.dataset.link ?? null);
                    }}
                    onPointerLeave={() => setHovered(null)}
                    onDragOver={(e) => e.dataTransfer.types.includes("Files") && e.preventDefault()}
                    onDrop={(e) => {
                        e.preventDefault();
                        void addImages([...e.dataTransfer.files], { x: e.clientX, y: e.clientY });
                    }}
                >
                    <div ref={world} className="rm-world" style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.zoom})` }}>
                        <Contents
                            scene={scene}
                            lit={lit}
                            selection={selection}
                            editing={editing}
                            locked={locked}
                            labels={filters.labels}
                            joining={live.joining}
                            erased={live.erased}
                            documents={documents}
                            onPatch={patchItem}
                            onStopEditing={stopEditing}
                            onHeight={setHeight}
                            onOpenDocument={onOpenDocument}
                        />
                        {marquee && (
                            <div
                                className="rm-marquee"
                                style={{ left: marquee.x, top: marquee.y, width: marquee.w, height: marquee.h, borderWidth: 1 / view.zoom }}
                            />
                        )}
                        {stroke && (
                            <svg className="rm-lines" width="1" height="1">
                                <path
                                    className="rm-stroke"
                                    d={strokePath(stroke, 1, 1)}
                                    style={{ stroke: pen.color || "var(--rm-ink)", strokeWidth: pen.size }}
                                />
                            </svg>
                        )}
                    </div>
                </div>

                {cards?.length === 0 && data?.map.items.length === 0 && (
                    <EmptyMap left={insets.left} onAdd={locked ? undefined : focusNewCard} />
                )}

                {data && cards && (
                    <SidePanel
                        ref={search}
                        data={data}
                        cards={cards}
                        binder={binder}
                        editable={!locked}
                        open={panel.open}
                        onOpen={(open) => setPanel({ open })}
                        // Kept by an earlier version with another name.
                        tab={panel.tab === "notes" || panel.tab === "documents" ? panel.tab : "cast"}
                        onTab={(tab) => setPanel({ tab })}
                        onGo={goTo}
                        onHover={setHovered}
                        onHide={(id, hidden) => change(edit.hide([id], hidden))}
                        onPlace={(id, at) => {
                            const p = pointAt(at);
                            change(edit.put([[id, { x: Math.round(p.x - CARD.w / 2), y: Math.round(p.y - CARD.h / 2) }]]));
                            selectOne(id);
                        }}
                        onAddDocument={addDocument}
                        onAddCard={onAddCard}
                        kinds={props.kinds}
                    />
                )}

                <TopBar
                    count={data && cards && { cards: cards.length, lines: data.relationships.length }}
                    onClose={() => void close()}
                    onFind={focusSearch}
                    onArrange={
                        locked || !still || scene.cast.length === 0
                            ? undefined
                            : () => {
                                  selectOne(null);
                                  reorder();
                              }
                    }
                    onExport={scene.boxes.size ? () => void exportPicture() : undefined}
                >
                    <Popover title={t("What is shown")} icon={<IconSliders size={16} />} side="down">
                        {() => (
                            <ViewMenu
                                relationships={data?.relationships ?? []}
                                filters={filters}
                                onFilters={setFilters}
                                background={background}
                                onBackground={locked ? undefined : (id) => change(edit.setBackground(id), "background")}
                            />
                        )}
                    </Popover>
                </TopBar>

                {details && data && cards && (
                    <DetailsPanel
                        details={details}
                        data={data}
                        cards={cards}
                        editable={!locked}
                        change={change}
                        onTag={onTag}
                        onProfile={setProfile}
                        onOpenSheet={(id) => void close(id)}
                        onJoin={join}
                        onDelete={remove}
                        onSelect={selectOne}
                        onGo={goTo}
                        onHover={setHovered}
                    />
                )}

                {barBox && (
                    <ItemBar
                        items={chosen}
                        box={barBox}
                        view={view}
                        size={size}
                        left={panel.open ? 276 : 12}
                        onPatch={patchItem}
                        onPaint={(color) => change(edit.paint(selection, color), "paint")}
                        onOrder={(where) => change(edit.reorder(selection, where))}
                        onDuplicate={duplicate}
                        onDelete={remove}
                    />
                )}

                <ZoomBar
                    left={panel.open ? 264 : 12}
                    zoom={view.zoom}
                    onZoom={(factor) => control.zoomAt(control.center(insets), factor, true)}
                    onZoomReset={() => control.zoomAt(control.center(insets), 1 / view.zoom, true)}
                    onFit={fitAll}
                    locked={locked}
                    canUnlock={!readOnly}
                    onLock={(on) => {
                        setLock({ on });
                        setEditing(null);
                    }}
                    minimap={panel.minimap}
                    onMinimap={(minimap) => setPanel({ minimap })}
                />
                {panel.minimap && !details && (
                    <Minimap
                        scene={scene}
                        view={view}
                        size={size}
                        onGo={(p) => control.set({ ...view, x: size.w / 2 - p.x * view.zoom, y: size.h / 2 - p.y * view.zoom })}
                    />
                )}
                {!locked && (
                    <Tools
                        left={insets.left + 46}
                        right={insets.right}
                        width={size.w}
                        tool={tool}
                        onTool={setTool}
                        pen={pen}
                        onPen={setPen}
                        onAdd={addNew}
                        onImages={(files) => void addImages(files)}
                        canUndo={canUndo}
                        canRedo={canRedo}
                        onUndo={undo}
                        onRedo={redo}
                    />
                )}
                {notice && (
                    <div className="rm-float rm-notice" role="status">
                        {notice}
                    </div>
                )}

                {edited &&
                    props.profile(
                        edited,
                        () => void close(edited),
                        () => setProfile(null),
                    )}
            </div>
        </SubjectContext.Provider>
    );
}
