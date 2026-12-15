/// Everything about what is picked.

import { useEffect, useRef, type ReactNode } from "react";
import { t } from "../../../shared/i18n";
import { IconAlignCenter, IconAlignJustify, IconAlignLeft, IconAlignRight, IconBold, IconCopy, IconItalic, IconLock, IconToBack, IconToFront, IconTrash, IconUnlock } from "../../../shared/ui/Icons";
import { Measure } from "../../Book View/components/Measure";
import { Field, percent, Section, Segment, Slider, Toggle } from "../../World Map/components/controls";
import { linesOf } from "../engine/paint";
import type { ChangeCover } from "../hooks/useCover";
import { checkIsbn } from "../lib/ean";
import { changeItem, FIELDS, PANELS, wordsOf, type BookNames, type Cover, type CoverItem, type ShapeItem, type TextItem } from "../lib/model";
import type { Sheet } from "../lib/sheet";
import { nameOf, SHAPE_NAMES, type Trouble } from "../lib/troubles";
import { ColorPick, FontPick } from "./controls";
import { PictureFields } from "./PictureFields";

interface Props {
    item: CoverItem;
    cover: Cover;
    sheet: Sheet;
    names: BookNames;
    fonts: readonly string[];
    troubles: Trouble[];
    /** The text is going to be written: its box takes the keys. */
    writing: boolean;
    onWriting: () => void;
    onChange: ChangeCover;
    onOrder: (to: "front" | "back") => void;
    onCopy: () => void;
    onDelete: () => void;
    ornament: (id: string) => string;
}

export function ItemPanel({ item, cover, sheet, names, fonts, troubles, writing, onWriting, onChange, onOrder, onCopy, onDelete, ornament }: Props) {
    const set = (patch: Partial<CoverItem>, key?: string) => onChange((old) => changeItem(old, item.id, patch), key && `${item.id} ${key}`);
    const action = (title: string, icon: ReactNode, run: () => void, on?: boolean) => (
        <button type="button" className={`rm-button${on ? " active" : ""}`} title={title} aria-label={title} aria-pressed={on} onClick={run}>
            {icon}
        </button>
    );
    return (
        <>
            <header className="cv-item-head">
                <h2>{item.kind === "text" ? (item.field && item.field in HEADINGS ? t(HEADINGS[item.field]) : t("Text")) : nameOf(item, names, ornament)}</h2>
                <small>{t(PANELS.find((p) => p.id === item.panel)!.name)}</small>
                <div>
                    {action(t("To the front"), <IconToFront size={15} />, () => onOrder("front"))}
                    {action(t("To the back"), <IconToBack size={15} />, () => onOrder("back"))}
                    {item.kind !== "barcode" && action(t("Duplicate (Ctrl+D)"), <IconCopy size={15} />, onCopy)}
                    {action(item.locked ? t("Let it move") : t("Keep it in its place"), item.locked ? <IconLock size={15} /> : <IconUnlock size={15} />, () => set({ locked: !item.locked }), item.locked)}
                    {action(t("Delete"), <IconTrash size={15} />, onDelete)}
                </div>
            </header>
            <Troubles list={troubles} />
            {item.kind === "text" && <TextFields item={item} cover={cover} sheet={sheet} names={names} fonts={fonts} writing={writing} onWriting={onWriting} set={set} />}
            {item.kind === "shape" && <ShapeFields item={item} cover={cover} set={set} />}
            {item.kind === "picture" && (
                <Section title={t("Picture")}>
                    <PictureFields picture={item} onChange={(patch) => set(patch, "picture")} />
                </Section>
            )}
            {item.kind === "barcode" && (
                <Section>
                    <Field label={t("ISBN")}>
                        <input type="text" inputMode="numeric" placeholder="978-84-…" value={item.isbn} onChange={(e) => set({ isbn: e.target.value }, "isbn")} />
                    </Field>
                    <p className="wm-hint">{checkIsbn(item.isbn) === "right" ? t("The bars are drawn as the shops read them.") : t("Write the 13 digits that the ISBN agency gave you. Without them the code is not printed.")}</p>
                </Section>
            )}
            <Section title={t("Position")}>
                <div className="bk-measures">
                    <Measure label={t("Width")} unit="mm" value={item.w} min={2} max={600} step={1} onChange={(w) => set({ w }, "w")} />
                    <Measure label={t("Height")} unit="mm" value={item.h} min={1} max={600} step={1} onChange={(h) => set({ h }, "h")} />
                    <Measure label={t("From the middle, across")} unit="mm" value={item.x} min={-600} max={600} step={0.5} onChange={(x) => set({ x }, "x")} />
                    <Measure label={t("From the middle, down")} unit="mm" value={item.y} min={-600} max={600} step={0.5} onChange={(y) => set({ y }, "y")} />
                </div>
                <Slider label={t("Turned")} value={item.turn ?? 0} min={-180} max={180} show={(v) => `${Math.round(v)}°`} onChange={(turn) => set({ turn }, "turn")} />
                <Slider label={t("Opacity")} value={item.opacity ?? 1} min={0.05} max={1} step={0.01} show={percent} onChange={(opacity) => set({ opacity }, "opacity")} />
            </Section>
        </>
    );
}

const HEADINGS: Record<string, string> = { title: "Title", subtitle: "Subtitle", author: "Author", quote: "Quote", blurb: "Text of the back", about: "About the author", label: "Label" };

export function Troubles({ list, onPick }: { list: Trouble[]; onPick?: (id: string) => void }) {
    if (!list.length) return null;
    return (
        <ul className="cv-troubles">
            {list.map(({ item, text }) => (
                <li key={`${item ?? ""}${text}`}>
                    {item && onPick ? (
                        <button type="button" onClick={() => onPick(item)}>
                            {text}
                        </button>
                    ) : (
                        text
                    )}
                </li>
            ))}
        </ul>
    );
}

type SetItem<T> = (patch: Partial<T>, key?: string) => void;

interface TextProps extends Pick<Props, "cover" | "sheet" | "names" | "fonts" | "writing" | "onWriting"> {
    item: TextItem;
    set: SetItem<TextItem>;
}

function TextFields({ item, cover, sheet, names, fonts, writing, onWriting, set }: TextProps) {
    const area = useRef<HTMLTextAreaElement>(null);
    useEffect(() => {
        if (!writing) return;
        area.current?.focus();
        area.current?.select();
        onWriting();
    }, [writing]);
    const { words, hint } = wordsOf(item, names);
    const { lines } = linesOf(item, sheet, names);
    const long = ["blurb", "about"].includes(item.field ?? "") || item.align === "justify" || item.text.length > 90;
    const follows = (item.field === "title" || item.field === "author") && !item.text.trim() && !hint;
    const style = (title: string, icon: ReactNode, key: "bold" | "italic" | "caps") => (
        <button type="button" className={`rm-button${item[key] ? " active" : ""}`} title={title} aria-label={title} aria-pressed={!!item[key]} onClick={() => set({ [key]: !item[key] })}>
            {icon}
        </button>
    );
    return (
        <>
            <Section>
                <textarea
                    ref={area}
                    className="cv-words"
                    aria-label={t("Text")}
                    rows={long ? 8 : 2}
                    value={item.text}
                    placeholder={item.field && FIELDS[item.field] ? words : t("Write here")}
                    onChange={(e) => set({ text: e.target.value }, "text")}
                />
                {follows && <p className="wm-hint">{item.field === "title" ? t("It is the title of the book. Write here only if the cover has another one.") : t("It is the author of the book. Write here only if the cover has another one.")}</p>}
                {hint && item.field && item.field in FIELDS && <p className="wm-hint">{t("Until it is written, it is not printed.")}</p>}
            </Section>
            <Section title={t("Letters")}>
                <FontPick value={item.font} fonts={fonts} onChange={(font) => set({ font })} />
                <div className="cv-type">
                    <Measure label={t("Size")} unit="pt" value={item.size} min={4} max={400} step={1} onChange={(size) => set({ size }, "size")} />
                    <div className="cv-styles">
                        {style(t("Bold"), <IconBold size={15} />, "bold")}
                        {style(t("Italic"), <IconItalic size={15} />, "italic")}
                        {style(t("Capitals"), <b className="cv-caps">AA</b>, "caps")}
                    </div>
                </div>
                {item.fit !== "fixed" && Math.abs(lines.size - item.size) > 0.3 && <p className="wm-hint">{t("It is seen at {n} pt, to fit in its box.", { n: Math.round(lines.size * 10) / 10 })}</p>}
                <Segment
                    label={t("Size of the letters")}
                    value={item.fit}
                    options={[
                        { id: "fit", name: t("Fits") },
                        { id: "fill", name: t("Fills") },
                        { id: "fixed", name: t("Fixed") },
                    ]}
                    onChange={(fit) => set({ fit })}
                />
                <ColorPick label={t("Colour")} value={item.color} cover={cover} onChange={(color) => set({ color }, "color")} />
            </Section>
            <Section title={t("Lines")}>
                <div className="wm-row">
                    <Segment
                        label={t("Alignment")}
                        value={item.align}
                        options={[
                            { id: "left", name: t("Left"), icon: <IconAlignLeft size={15} /> },
                            { id: "center", name: t("Centre"), icon: <IconAlignCenter size={15} /> },
                            { id: "right", name: t("Right"), icon: <IconAlignRight size={15} /> },
                            { id: "justify", name: t("Justified"), icon: <IconAlignJustify size={15} /> },
                        ]}
                        onChange={(align) => set({ align })}
                    />
                    <Segment
                        label={t("In its box")}
                        value={item.valign}
                        options={[
                            { id: "top", name: t("Top"), icon: <BoxIcon at={4} /> },
                            { id: "middle", name: t("Middle"), icon: <BoxIcon at={9} /> },
                            { id: "bottom", name: t("Bottom"), icon: <BoxIcon at={14} /> },
                        ]}
                        onChange={(valign) => set({ valign })}
                    />
                </div>
                <Slider label={t("Between lines")} value={item.leading} min={0.7} max={2.4} step={0.01} show={(v) => v.toFixed(2)} onChange={(leading) => set({ leading }, "leading")} />
                <Slider label={t("Between letters")} value={item.spacing} min={-8} max={60} step={0.5} show={(v) => String(v)} onChange={(spacing) => set({ spacing }, "spacing")} />
                <Slider label={t("Shadow")} value={item.shadow ?? 0} min={0} max={1} step={0.01} show={percent} onChange={(shadow) => set({ shadow }, "shadow")} />
            </Section>
        </>
    );
}

/** Two lines of text at the top, in the middle or at the bottom of a box. */
const BoxIcon = ({ at }: { at: number }) => (
    <svg width={15} height={15} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" aria-hidden="true">
        <rect x="2.5" y="2.5" width="19" height="19" rx="2" opacity={0.45} />
        <path d={`M7 ${at + 3}h10M7 ${at + 6.5}h6`} />
    </svg>
);

function ShapeFields({ item, cover, set }: { item: ShapeItem; cover: Cover; set: SetItem<ShapeItem> }) {
    const ornament = item.shape.startsWith("ornament:");
    const always = ["line", "frame", "double", "corners"].includes(item.shape);
    return (
        <Section title={t("Look")}>
            {!ornament && (
                <select aria-label={t("Shape")} value={item.shape} onChange={(e) => set({ shape: e.target.value, line: ["line", "frame", "double", "corners"].includes(e.target.value) ? item.line || 0.7 : undefined })}>
                    {Object.entries(SHAPE_NAMES).map(([id, name]) => (
                        <option key={id} value={id}>
                            {t(name)}
                        </option>
                    ))}
                </select>
            )}
            <ColorPick label={t("Colour")} value={item.color} cover={cover} onChange={(color) => set({ color }, "color")} />
            {!ornament && !always && <Toggle label={t("Only its outline")} value={!!item.line} onChange={(on) => set({ line: on ? 0.6 : undefined })} />}
            {!ornament && (always || !!item.line) && <Slider label={t("Thickness")} value={item.line ?? 0.6} min={0.1} max={12} step={0.1} curve show={(v) => `${v} mm`} onChange={(line) => set({ line }, "line")} />}
            {["box", "frame", "double", "label"].includes(item.shape) && <Slider label={t("Corners")} value={item.radius ?? 0} min={0} max={40} step={0.5} show={(v) => `${v} mm`} onChange={(radius) => set({ radius }, "radius")} />}
        </Section>
    );
}
