/// The family tree: the characters of the story who are family, arranged by
/// generations. There is nothing to place: it is drawn from what the
/// relationships say, and what is changed here is changed in them
/// (`lib/changes.ts`).
///
/// It covers the workspace while open, like the maps. `lib/family.ts` reads
/// the family behind the relationships and `lib/drawing.ts` draws it.

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { api, type RelationshipMapDto } from "../../shared/ipc";
import { t } from "../../shared/i18n";
import { useCharacters } from "../Characters/characters";
import { CharacterDialog } from "../Characters/components/CharacterDialog";
import { Minimap, ZoomBar } from "../Relationship Map/components/ZoomBar";
import { useMapData } from "../Relationship Map/hooks/useMapData";
import { useNotice } from "../Relationship Map/hooks/useNotice";
import { useStored } from "../Relationship Map/hooks/useStored";
import { useView, type Insets } from "../Relationship Map/hooks/useView";
import { findBackground, gridStep } from "../Relationship Map/lib/backgrounds";
import { only, remove } from "../Relationship Map/lib/changes";
import { drawMap } from "../Relationship Map/lib/exportMap";
import { grow } from "../Relationship Map/lib/geometry";
import type { MapProps } from "../Relationship Map/StoryMap";
import { EmptyTree } from "./components/EmptyTree";
import { PeoplePanel } from "./components/PeoplePanel";
import { PersonCard } from "./components/PersonCard";
import { PersonPanel } from "./components/PersonPanel";
import { CouplePanel, LoosePanel } from "./components/TiePanel";
import { TreeTop, ViewBar, type Look } from "./components/TreeBars";
import { TreeLines } from "./components/TreeLines";
import { useCanvas } from "./hooks/useCanvas";
import { useJoining, type Over } from "./hooks/useJoining";
import { useTree } from "./hooks/useTree";
import { useTreeKeyboard, type Step } from "./hooks/useTreeKeyboard";
import { nameStranger, relate, setGender, setTie, settle, type Relative, type Wish } from "./lib/changes";
import { isStranger } from "./lib/family";
import { ancestorsOf, childrenOf, EVERYONE, parentsOf, type View } from "./lib/views";
import type { Gender } from "./lib/words";
import "../Relationship Map/relationship-map.css";
import "./family-tree.css";

interface Props extends MapProps {
    /** Show somebody on the relationship map instead. */
    onMap: (id: string) => void;
}

type Picked = { is: "person" | "couple" | "loose"; id: string } | null;

const LOOK: Look = { ground: "paper", kin: true, minimap: false, panel: true };
const DETAILS_WIDTH = 308;
/** Around the tree, when all of it is on screen. */
const MARGIN = 26;

export function FamilyTree({ project, focus, readOnly, reloadToken, flushRef, error, onChanged, onSave, onClose, onError, onMap }: Props) {
    const canvas = useRef<HTMLDivElement>(null);
    const world = useRef<HTMLDivElement>(null);
    const search = useRef<HTMLInputElement>(null);
    const { characters, create } = useCharacters();
    const { data, current, change, undo, redo, canUndo, canRedo, flush } = useMapData({ about: "characters", readOnly, reloadToken, onSaved: onChanged, onError });
    const { view, remembered, control } = useView(canvas, `sf.tree.view.${project.project_id}`);
    const [look, setLook] = useStored<Look>("sf.tree.look", LOOK);
    const [shown, setShown] = useStored<View>(`sf.tree.shown.${project.project_id}`, EVERYONE);
    const { notice, say } = useNotice(error);

    const [picked, setPicked] = useState<Picked>(focus ? { is: "person", id: focus } : null);
    const [hovered, setHovered] = useState<string | null>(null);
    const [adding, setAdding] = useState<Relative | null>(null);
    const [profile, setProfile] = useState<string | null>(null);

    const who = picked?.is === "person" ? picked.id : null;
    const { people, ties, folk, kin, drawing } = useTree(data?.relationships, characters, shown, who);
    const ready = !!data && !!characters;
    const selected = who && (people.has(who) || folk.people.includes(who)) ? who : null;
    const couple = picked?.is === "couple" ? folk.unions.find((u) => u.id === picked.id) : undefined;
    const loose = picked?.is === "loose" ? folk.loose.find((l) => l.id === picked.id) : undefined;
    const details = !!(selected || couple || loose);
    const editable = !readOnly;
    const nameOf = (id: string) => people.get(id)?.name ?? t("Unknown");

    const insets = useMemo<Insets>(() => ({ left: look.panel ? 264 : 12, right: details ? DETAILS_WIDTH : 12, top: 70, bottom: 72 }), [look.panel, details]);
    const covered = useRef(insets);
    covered.current = insets;

    const pick = useCallback((id: string | null) => {
        setPicked(id ? { is: "person", id } : null);
        setAdding(null);
    }, []);

    // ---- Where things are on screen ----------------------------------------

    /** Somebody to bring to the screen when they are drawn. */
    const pending = useRef<{ id: string; middle: boolean } | null>(focus ? { id: focus, middle: true } : null);
    const before = useRef(drawing);
    const begun = useRef(false);

    useLayoutEffect(() => {
        const old = before.current;
        before.current = drawing;
        if (!ready) return;
        if (!begun.current) {
            begun.current = true;
            if (!remembered && drawing.cards.size) control.fit(grow(drawing.box, MARGIN), covered.current, { smooth: false });
        } else if (old !== drawing && who) {
            // The tree moves around the one that is being looked at.
            const [a, b] = [old.cards.get(who), drawing.cards.get(who)];
            const { x, y, zoom } = control.now.current;
            if (a && b) control.set({ x: x - (b.x - a.x) * zoom, y: y - (b.y - a.y) * zoom, zoom });
        }
        const wanted = pending.current;
        const box = wanted && drawing.cards.get(wanted.id);
        if (!wanted || !box) return;
        pending.current = null;
        if (wanted.middle) control.goTo({ x: box.x + box.w / 2, y: box.y + box.h / 2 }, { ...covered.current, right: DETAILS_WIDTH });
        else control.reveal(grow(box, 24), { ...covered.current, right: DETAILS_WIDTH });
    });

    const go = useCallback(
        (id: string, middle = true) => {
            pending.current = { id, middle };
            pick(id);
            // Somebody that the view leaves out.
            if (!before.current.cards.has(id)) setShown(EVERYONE);
        },
        [pick, setShown],
    );

    const fitAll = () => control.fit(drawing.cards.size ? grow(drawing.box, MARGIN) : null, insets);
    const fitting = useRef(false);
    const showOnly = (next: View) => {
        setShown(next);
        fitting.current = true;
    };
    useEffect(() => {
        if (!fitting.current) return;
        fitting.current = false;
        control.fit(grow(drawing.box, MARGIN), covered.current);
    }, [drawing, control]);

    // ---- Opening, closing and messages -------------------------------------

    useEffect(() => {
        flushRef.current = flush;
        canvas.current?.focus();
        return () => {
            flushRef.current = null;
        };
    }, [flush, flushRef]);

    /** The relationships that the sheets behind the tree show. */
    const opened = useRef<RelationshipMapDto["relationships"] | null>(null);
    if (data && !opened.current) opened.current = data.relationships;
    const close = async (open?: string) => {
        await flush();
        onClose(current.current?.relationships !== (opened.current ?? undefined), open);
    };
    const save = async () => {
        await flush();
        if (await onSave()) say(t("Project saved"));
    };

    // ---- Changing the family -----------------------------------------------

    const addTo = (me: string, other: string, wish: Wish) => {
        change(relate(folk, me, other, wish));
        setAdding(null);
        pending.current = { id: other, middle: false };
    };
    const nameIt = (stranger: string, character: string, gender: Gender | null) => {
        change(nameStranger(folk, stranger, character, gender));
        go(character, false);
    };

    const drop = (dragged: string, over: Over) => {
        if (!over.zone) return nameIt(over.id, dragged, folk.genders.get(dragged) ?? null);
        const me = over.id;
        if (over.zone === "parent" && ancestorsOf(folk, dragged).has(me)) return say(t("{a} comes from {b}, so cannot be over them.", { a: nameOf(dragged), b: nameOf(me) }));
        if (over.zone === "child" && ancestorsOf(folk, me).has(dragged)) return say(t("{a} comes from {b}, so cannot be over them.", { a: nameOf(me), b: nameOf(dragged) }));
        const partner = folk.unions.find((u) => (u.a === me || u.b === me) && u.bond !== "former" && u.a !== dragged && u.b !== dragged);
        const also = over.zone === "child" && partner ? (partner.a === me ? partner.b : partner.a) : null;
        addTo(me, dragged, { is: over.zone, gender: folk.genders.get(dragged) ?? null, nature: "blood", bond: "married", sibling: "full", also: also && !isStranger(also) ? also : null });
        pick(dragged);
    };
    const { over, grab } = useJoining({ nameOf, onClick: pick, onDrop: drop });
    const { panning, onPointerDown } = useCanvas({ canvas, view: control, onEmpty: () => pick(null) });

    const untie = (id: string) => {
        change(remove(only(id)));
        setPicked((old) => (old?.is === "person" ? old : null));
    };

    function step(to: Step) {
        const from = selected ? drawing.cards.get(selected) : undefined;
        if (!selected || !from) {
            const first = drawing.cards.keys().next().value;
            if (first) go(first);
            return;
        }
        const beside = () => [...drawing.cards].filter(([, b]) => b.y === from.y && (to === "left" ? b.x < from.x : b.x > from.x)).map(([id]) => id);
        const ids = to === "up" ? parentsOf(folk, selected) : to === "down" ? childrenOf(folk, selected) : beside();
        const far = (id: string) => Math.abs((drawing.cards.get(id)?.x ?? Infinity) - from.x);
        const [next] = ids.filter((id) => drawing.cards.has(id)).sort((a, b) => far(a) - far(b));
        if (next) go(next, false);
    }

    const focusField = (selector: string) => {
        setLook({ panel: true });
        window.setTimeout(() => document.querySelector<HTMLInputElement>(selector)?.focus());
    };

    useTreeKeyboard({
        canvas,
        onSave: () => void save(),
        onFind: () => focusField(".rm-search input"),
        onUndo: undo,
        onRedo: redo,
        onStep: step,
        onEdit: () => selected && people.has(selected) && editable && setProfile(selected),
        onDelete: () => editable && (couple?.tie ?? loose?.id) && untie((couple?.tie ?? loose?.id)!),
        onZoom: (factor) => control.zoomAt(control.center(insets), factor, true),
        onFit: fitAll,
        onEscape: () => (adding ? setAdding(null) : pick(null)),
        onClose: () => void close(),
    });

    async function exportPicture() {
        if (!world.current) return;
        try {
            say(t("Drawing the tree…"));
            const picture = await drawMap(world.current, grow(drawing.box, 60), ground);
            const path = await api.exportRelationshipMap(picture, `${project.name} - ${t("Family tree")}`);
            say(path ? t("Saved to {path}", { path }) : null);
        } catch (e) {
            say(t("The tree could not be drawn."));
            onError(String(e));
        }
    }

    // ---- Drawing -----------------------------------------------------------

    const ground = findBackground(look.ground);
    const edited = profile ? people.get(profile) : undefined;
    const minimap = useMemo(() => ({ boxes: drawing.cards, items: [], cast: [...drawing.cards.keys()].map((id) => ({ id, color: people.get(id)?.color ?? "var(--text-muted)" })) }), [drawing, people]);
    const openAdding = useCallback((is: Relative) => setAdding(is), []);
    const shared = { people, folk, editable, onSelect: (id: string) => go(id, false), onUntie: untie, onClose: () => pick(null) };

    return (
        <div
            className="rm-root ft-root"
            data-ground={ground}
            // The buttons do not take the focus from what is being written.
            onMouseDown={(e) => {
                const target = e.target as Element;
                if (target.closest(".rm-float") && !target.closest("input, textarea, select")) e.preventDefault();
            }}
        >
            <div
                ref={canvas}
                tabIndex={-1}
                className={`rm-canvas rm-ground tool-hand${panning ? " panning" : ""}`}
                data-ground={ground}
                style={{ "--x": `${view.x}px`, "--y": `${view.y}px`, "--step": `${gridStep(view.zoom)}px` } as React.CSSProperties}
                onPointerDown={(e) => {
                    const id = (e.target as Element).closest<HTMLElement>("[data-person]")?.dataset.person;
                    if ((e.target as Element).closest(".ft-plus")) return;
                    if (id && e.button === 0 && editable && !isStranger(id)) return grab(e, id);
                    onPointerDown(e, id ? () => pick(id) : undefined);
                }}
                onDoubleClick={(e) => {
                    const id = (e.target as Element).closest<HTMLElement>("[data-person]")?.dataset.person;
                    if (id && editable && people.has(id) && !(e.target as Element).closest(".ft-plus")) setProfile(id);
                }}
                onPointerOver={(e) => !e.buttons && setHovered((e.target as Element).closest<HTMLElement>("[data-person]")?.dataset.person ?? null)}
                onPointerLeave={() => setHovered(null)}
            >
                <div ref={world} className="rm-world" style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.zoom})` }}>
                    <TreeLines
                        drawing={drawing}
                        selected={picked && picked.is !== "person" ? picked.id : null}
                        lit={hovered ?? selected}
                        onSelect={(is, id) => {
                            if (is !== "family") return setPicked({ is, id });
                            const { parents = [], children = [] } = folk.families.find((f) => f.id === id) ?? {};
                            if (parents.length === 2) setPicked({ is: "couple", id: parents.join("|") });
                            else pick(parents[0] ?? children[0] ?? null);
                        }}
                    />
                    {[...drawing.cards].map(([id, box]) => (
                        <PersonCard
                            key={id}
                            id={id}
                            person={people.get(id)}
                            x={box.x}
                            y={box.y}
                            kin={look.kin && selected && selected !== id ? kin.name(id, selected) : null}
                            state={`${id === selected || couple?.a === id || couple?.b === id ? "selected" : ""}${over?.id === id ? " target" : ""}`}
                            zone={over?.id === id ? over.zone : null}
                            onAdd={id === selected && editable && people.has(id) && !adding ? openAdding : undefined}
                        />
                    ))}
                </div>
            </div>

            {ready && !drawing.cards.size && <EmptyTree left={insets.left} characters={characters} onPick={go} onAdd={editable ? () => focusField(".rm-add input") : undefined} />}

            {ready && (
                <PeoplePanel
                    ref={search}
                    characters={characters}
                    folk={folk}
                    kin={kin}
                    selected={selected}
                    editable={editable}
                    open={look.panel}
                    onOpen={(panel) => setLook({ panel })}
                    onGo={go}
                    onHover={setHovered}
                    onGrab={(e, id) => grab(e, id, false)}
                    onCreate={create}
                />
            )}

            <TreeTop
                count={ready ? { people: folk.people.filter((id) => !isStranger(id)).length, families: new Set(folk.families.filter((f) => f.parents.length).map((f) => f.parents.join())).size } : null}
                editable={editable}
                canUndo={canUndo}
                canRedo={canRedo}
                onUndo={undo}
                onRedo={redo}
                onClose={() => void close()}
                onFind={() => focusField(".rm-search input")}
                onExport={drawing.cards.size ? () => void exportPicture() : undefined}
                look={{ ...look, ground }}
                onLook={setLook}
                troubles={folk.troubles}
                nameOf={nameOf}
                onGo={go}
            />

            {selected && (
                <PersonPanel
                    key={`person-${selected}`}
                    id={selected}
                    ties={ties}
                    kin={kin}
                    adding={adding}
                    onAdding={setAdding}
                    onRelate={(other, wish) => addTo(selected, other, wish)}
                    onCreate={create}
                    onName={(character, gender) => nameIt(selected, character, gender)}
                    onTie={(id, tie) => change(setTie(folk, id, tie))}
                    onGender={(gender) => change(setGender(selected, gender))}
                    onEdit={() => setProfile(selected)}
                    onOpenSheet={() => void close(selected)}
                    onMap={async () => {
                        await close();
                        onMap(selected);
                    }}
                    onHover={setHovered}
                    {...shared}
                />
            )}
            {couple && (
                <CouplePanel
                    key={`couple-${couple.id}`}
                    union={couple}
                    kin={kin}
                    onBond={(bond) => change(couple.tie ? setTie(folk, couple.tie, { is: "union", bond }) : settle(folk, couple.a, couple.b, { is: "union", bond }))}
                    onChild={(child, wish) => addTo(couple.a, child, wish)}
                    onCreate={create}
                    onHover={setHovered}
                    {...shared}
                />
            )}
            {loose && (
                <LoosePanel
                    key={`loose-${loose.id}`}
                    loose={loose}
                    onSettle={(from, to, tie) => {
                        change(settle(folk, from, to, tie));
                        go(from, false);
                    }}
                    {...shared}
                />
            )}

            <ZoomBar
                left={look.panel ? 264 : 12}
                zoom={view.zoom}
                onZoom={(factor) => control.zoomAt(control.center(insets), factor, true)}
                onZoomReset={() => control.zoomAt(control.center(insets), 1 / view.zoom, true)}
                fitTitle={t("See the whole tree")}
                onFit={fitAll}
                minimap={look.minimap}
                onMinimap={(on) => setLook({ minimap: on })}
            />
            {look.minimap && !details && drawing.cards.size > 0 && (
                <Minimap
                    scene={minimap}
                    view={view}
                    size={{ w: canvas.current?.clientWidth ?? 0, h: canvas.current?.clientHeight ?? 0 }}
                    onGo={(p) => control.set({ ...view, x: (canvas.current?.clientWidth ?? 0) / 2 - p.x * view.zoom, y: (canvas.current?.clientHeight ?? 0) / 2 - p.y * view.zoom })}
                />
            )}
            {folk.people.length > 0 && <ViewBar view={shown} who={selected && folk.people.includes(selected) ? selected : null} nameOf={nameOf} onView={showOnly} left={insets.left + 40} right={insets.right} />}
            {notice && (
                <div className="rm-float rm-notice" role="status">
                    {notice}
                </div>
            )}
            {edited && <CharacterDialog key={edited.id} character={edited} onOpenSheet={() => void close(edited.id)} onClose={() => setProfile(null)} onError={onError} />}
        </div>
    );
}
