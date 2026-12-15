/// What can be changed of the things that are selected.

import { useEffect, useRef } from "react";
import { t, tn } from "../../../shared/i18n";
import { IconCopy, IconToBack, IconToFront, IconTrash } from "../../../shared/ui/Icons";
import { NO_MARK } from "../engine/scene/pins";
import { VARIANTS } from "../engine/sprites";
import { stampOf } from "../engine/stamps";
import * as edit from "../lib/edit";
import type { MapLabel, MapLine, Pin, Thing } from "../lib/model";
import { LINE_KINDS, lineName } from "../lib/names";
import { useEditor } from "../hooks/useEditor";
import { Colors, Field, percent, Section, Slider, Toggle } from "./controls";
import { IconDice, IconFlip } from "./icons";
import { Lettering } from "./options/DrawOptions";
import { StampImage } from "./StampImage";

export function duplicate(editor: ReturnType<typeof useEditor>) {
    const made = edit.copiesOf(editor.map, editor.selection);
    const ids = new Set([...made.things, ...made.labels, ...made.lines].map((x) => x.id));
    if (!ids.size) return;
    const step = 22 * editor.pixel;
    editor.change((map) => edit.moveBy(edit.add(map, made), ids, step, step));
    editor.select(ids);
}

export function SelectionPanel({ onOpenPlace }: { onOpenPlace: (place: string) => void }) {
    const editor = useEditor();
    const { selection, one, readOnly } = editor;
    if (!selection.size || (readOnly && one?.type !== "pin")) return null;
    const title = !one ? tn(selection.size, "{n} thing", "{n} things") : one.type === "thing" ? t(stampOf(one.item.stamp)?.name ?? "Picture") : one.type === "line" ? t(lineName(one.item.kind)) : one.type === "label" ? t("Name") : (editor.places.get(one.item.place)?.title ?? t("Place"));
    const copies = !one || one.type !== "pin";
    return (
        <aside className="wm-panel wm-right">
            <header>
                <h2>{title}</h2>
                {!readOnly && (
                    <>
                        {copies && (
                            <button type="button" className="wm-icon" title={t("Duplicate (Ctrl+D)")} aria-label={t("Duplicate (Ctrl+D)")} onClick={() => duplicate(editor)}>
                                <IconCopy size={15} />
                            </button>
                        )}
                        <button type="button" className="wm-icon" title={one?.type === "pin" ? t("Take off the map (Del)") : t("Delete (Del)")} aria-label={t("Delete (Del)")} onClick={() => editor.change((map) => edit.remove(map, selection))}>
                            <IconTrash size={15} />
                        </button>
                    </>
                )}
            </header>
            <div className="wm-body">
                {one?.type === "label" && <LabelFields label={one.item} />}
                {one?.type === "line" && <LineFields line={one.item} />}
                {one?.type === "pin" && <PinFields pin={one.item} onOpen={() => onOpenPlace(one.item.place)} />}
                {(one?.type === "thing" || !one) && <ThingFields things={editor.map.things.filter((x) => selection.has(x.id))} />}
            </div>
        </aside>
    );
}

function ThingFields({ things }: { things: Thing[] }) {
    const editor = useEditor();
    const ids = editor.selection;
    const [first] = things;
    if (!first) return null;
    const patch = (value: Parameters<typeof edit.patchThings>[2], group?: string) => editor.change((map) => edit.patchThings(map, ids, value), group);
    return (
        <>
            {things.length === 1 && (
                <Section>
                    <div className="wm-portrait">
                        <StampImage stamp={first.stamp} theme={editor.theme} pictures={editor.pictures} width={150} height={100} color={first.color} />
                    </div>
                </Section>
            )}
            <Section>
                <Slider label={t("Size")} value={first.size} min={6} max={2500} curve onChange={(size) => patch(things.length === 1 ? { size } : (x) => ({ size: Math.max(6, Math.round((x.size * size) / first.size)) }), "size")} />
                <Slider label={t("Turn")} value={first.turn} min={-180} max={180} show={(v) => `${Math.round(v)}°`} onChange={(turn) => patch({ turn }, "turn")} />
                <Slider label={t("Opacity")} value={first.opacity} min={0.05} max={1} step={0.01} show={percent} onChange={(opacity) => patch({ opacity }, "opacity")} />
                <Colors label={t("Colour")} value={first.color} onChange={(color) => patch({ color }, "color")} />
                <div className="wm-row">
                    <button type="button" className="wm-chip" title={t("Another shape")} aria-label={t("Another shape")} onClick={() => patch((x) => ({ variant: (x.variant + 1 + Math.floor(Math.random() * (VARIANTS - 1))) % VARIANTS }))}>
                        <IconDice size={16} />
                    </button>
                    <button type="button" className="wm-chip" title={t("Mirror")} aria-label={t("Mirror")} onClick={() => patch((x) => ({ flip: !x.flip }))}>
                        <IconFlip size={16} />
                    </button>
                    <button type="button" className="wm-chip" title={t("Bring to the front")} aria-label={t("Bring to the front")} onClick={() => editor.change((map) => edit.reorder(map, ids, true))}>
                        <IconToFront size={16} />
                    </button>
                    <button type="button" className="wm-chip" title={t("Send to the back")} aria-label={t("Send to the back")} onClick={() => editor.change((map) => edit.reorder(map, ids, false))}>
                        <IconToBack size={16} />
                    </button>
                </div>
            </Section>
        </>
    );
}

function LabelFields({ label }: { label: MapLabel }) {
    const editor = useEditor();
    const ids = editor.selection;
    const area = useRef<HTMLTextAreaElement>(null);
    // A new name is written at once, over the one it starts with.
    useEffect(() => {
        const write = () => window.setTimeout(() => (area.current?.focus(), area.current?.select()), 30);
        editor.write = write;
        if (label.text === t("Name") && editor.toolId === "text") write();
        return () => {
            editor.write = null;
        };
    }, [editor, label.id]); // eslint-disable-line react-hooks/exhaustive-deps
    const patch = (value: Partial<MapLabel>) => {
        editor.change((map) => edit.patchLabels(map, ids, value), `label.${Object.keys(value).join()}`);
        const { text: _, ...look } = value;
        if (editor.toolId === "text" && Object.keys(look).length) editor.set("text", look);
    };
    return (
        <>
            <Section>
                <textarea ref={area} className="wm-text" rows={2} value={label.text} aria-label={t("Name")} onChange={(e) => patch({ text: e.target.value })} />
            </Section>
            <Section>
                <Lettering value={label} onChange={patch} />
                <Slider label={t("Turn")} value={label.turn} min={-180} max={180} show={(v) => `${Math.round(v)}°`} onChange={(turn) => patch({ turn })} />
            </Section>
        </>
    );
}

function LineFields({ line }: { line: MapLine }) {
    const editor = useEditor();
    const patch = (value: Partial<MapLine>, group?: string) => editor.change((map) => edit.patchLines(map, editor.selection, value), group);
    return (
        <>
            <Section>
                <Field label={t("Name")}>
                    <input type="text" value={line.name} placeholder={t("Written along the line")} onChange={(e) => patch({ name: e.target.value }, "name")} />
                </Field>
                <Field label={t("Kind")}>
                    <select value={line.kind} onChange={(e) => patch({ kind: e.target.value as MapLine["kind"] })}>
                        {LINE_KINDS.map(({ id, name }) => (
                            <option key={id} value={id}>
                                {t(name)}
                            </option>
                        ))}
                    </select>
                </Field>
                <Slider label={t("Width")} value={line.width} min={2} max={60} step={0.5} curve onChange={(width) => patch({ width }, "width")} />
                <Colors label={t("Colour")} value={line.color} onChange={(color) => patch({ color }, "color")} />
                <Toggle label={t("With corners")} value={line.straight} onChange={(straight) => patch({ straight })} />
                {line.kind !== "region" && (
                    <button type="button" className="wm-wide" onClick={() => patch({ points: [...line.points].reverse() })}>
                        {t("Turn around")}
                    </button>
                )}
            </Section>
            <p className="wm-hint">{t("Drag the points to change its shape. A double click on the line adds a point, and Alt and a click take one away.")}</p>
        </>
    );
}

/** Drawings that make sense for a place. */
const MARKS = ["dot", "star-dot", "square-dot", "pin", "flag", "cross", "capital", "city", "town", "village", "hamlet", "house", "castle", "fort", "watchtower", "harbour", "temple", "monastery", "ruins", "standing-stones", "tents", "mine", "skull", "portal"];

function PinFields({ pin, onOpen }: { pin: Pin; onOpen: () => void }) {
    const editor = useEditor();
    const patch = (value: Partial<Pin>, group?: string) => editor.change((map) => edit.patchPins(map, editor.selection, value), group);
    if (editor.readOnly)
        return (
            <Section>
                <button type="button" className="wm-wide" onClick={onOpen}>
                    {t("Open its sheet")}
                </button>
            </Section>
        );
    return (
        <>
            <Section title={t("Mark")}>
                <div className="wm-stamps small" role="radiogroup" aria-label={t("Mark")}>
                    <button type="button" role="radio" aria-checked={pin.stamp === ""} className="word" onClick={() => patch({ stamp: "" })}>
                        {t("Its type")}
                    </button>
                    <button type="button" role="radio" aria-checked={pin.stamp === NO_MARK} className="word" onClick={() => patch({ stamp: NO_MARK })}>
                        {t("Name only")}
                    </button>
                    {MARKS.filter(stampOf).map((id) => (
                        <button key={id} type="button" role="radio" aria-checked={pin.stamp === id} title={t(stampOf(id)!.name)} aria-label={t(stampOf(id)!.name)} onClick={() => patch({ stamp: id })}>
                            <StampImage stamp={id} theme={editor.theme} pictures={editor.pictures} width={40} height={34} />
                        </button>
                    ))}
                </div>
            </Section>
            <Section>
                <Slider label={t("Size")} value={pin.size} min={0.2} max={8} step={0.01} curve show={percent} onChange={(size) => patch({ size }, "size")} />
                <Toggle label={t("Write its name")} value={pin.label} onChange={(label) => patch({ label })} />
                <button type="button" className="wm-wide" onClick={onOpen}>
                    {t("Open its sheet")}
                </button>
            </Section>
        </>
    );
}
