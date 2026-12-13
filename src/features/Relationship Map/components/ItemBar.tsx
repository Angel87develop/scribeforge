/// What can be done with the selected things, in a bar over them.

import { useLayoutEffect, useRef, useState } from "react";
import { t } from "../../../shared/i18n";
import type { MapItem } from "../../../shared/ipc";
import { IconCopy, IconToBack, IconToFront, IconTrash } from "../../../shared/ui/Icons";
import { QUOTE_STYLES } from "../../Quotes/styles";
import type { View } from "../hooks/useView";
import type { Box } from "../lib/geometry";
import { INK_COLORS, NOTE_COLORS, PALETTES, PEN_SIZES, SHAPES, TEXT_SIZES } from "../lib/items";
import type { Patch } from "./ItemView";
import { Swatches } from "./Swatches";

interface Props {
    items: MapItem[];
    /** What is selected, on the map. */
    box: Box;
    view: View;
    /** Of the canvas. */
    size: { w: number; h: number };
    /** What the panel covers of it. */
    left: number;
    onPatch: Patch;
    onPaint: (color: string) => void;
    onOrder: (where: "front" | "back") => void;
    onDuplicate: () => void;
    onDelete: () => void;
}

/** Free space left at the sides. */
const MARGIN = 12;
/** Height that the bar needs over the selection. */
const ABOVE = 110;

export function ItemBar({ items, box, view, size, left, onPatch, onPaint, onOrder, onDuplicate, onDelete }: Props) {
    const bar = useRef<HTMLDivElement>(null);
    const [half, setHalf] = useState(0);
    useLayoutEffect(() => setHalf((bar.current?.offsetWidth ?? 0) / 2), [items]);
    const x = (box.x + box.w / 2) * view.zoom + view.x;
    const top = box.y * view.zoom + view.y;
    const bottom = top + box.h * view.zoom;
    // Over the selection, or under it when there is no room.
    const below = top < ABOVE;
    const place = {
        left: Math.max(left + half, Math.min(size.w - MARGIN - half, x)),
        top: below ? Math.min(size.h - 130, Math.max(60, bottom + MARGIN)) : top - MARGIN,
    };
    const one = items.length === 1 ? items[0] : null;
    const colored = items.find((i) => "color" in i);
    const color = colored && "color" in colored ? colored.color : "";
    const button = (title: string, icon: React.ReactNode, onClick: () => void) => (
        <button type="button" className="rm-button" title={title} aria-label={title} onClick={onClick}>
            {icon}
        </button>
    );
    return (
        <div ref={bar} className={`rm-float rm-itembar${below ? " below" : ""}`} style={place}>
            {colored && <Swatches colors={colored.kind === "note" ? NOTE_COLORS : INK_COLORS} value={color} onChange={onPaint} />}
            {one?.kind === "text" && (
                <select
                    aria-label={t("Text size")}
                    title={t("Text size")}
                    value={one.size}
                    onChange={(e) => onPatch(one.id, { size: Number(e.target.value) })}
                >
                    {[...new Set([...TEXT_SIZES, one.size])]
                        .sort((a, b) => a - b)
                        .map((s) => (
                            <option key={s} value={s}>
                                {s}
                            </option>
                        ))}
                </select>
            )}
            {one?.kind === "quote" && (
                <select
                    aria-label={t("Quote styles")}
                    title={t("Quote styles")}
                    value={one.design}
                    onChange={(e) => onPatch(one.id, { design: e.target.value })}
                >
                    {QUOTE_STYLES.map((s) => (
                        <option key={s.id} value={s.id}>
                            {t(s.name)}
                        </option>
                    ))}
                </select>
            )}
            {one?.kind === "palette" && (
                <select
                    aria-label={t("Colour palettes")}
                    title={t("Colour palettes")}
                    value={PALETTES.findIndex((p) => p.colors.join() === one.colors.join())}
                    onChange={(e) => {
                        const p = PALETTES[Number(e.target.value)];
                        if (p) onPatch(one.id, { title: t(p.name), colors: [...p.colors] });
                    }}
                >
                    <option value={-1}>{t("Its own colours")}</option>
                    {PALETTES.map((p, i) => (
                        <option key={p.name} value={i}>
                            {t(p.name)}
                        </option>
                    ))}
                </select>
            )}
            {one?.kind === "shape" && (
                <>
                    <select
                        aria-label={t("Shapes")}
                        title={t("Shapes")}
                        value={one.shape}
                        onChange={(e) => onPatch(one.id, { shape: e.target.value })}
                    >
                        {SHAPES.map((s) => (
                            <option key={s.id} value={s.id}>
                                {t(s.name)}
                            </option>
                        ))}
                    </select>
                    <button
                        type="button"
                        className={`rm-button text${one.filled ? " active" : ""}`}
                        aria-pressed={one.filled}
                        onClick={() => onPatch(one.id, { filled: !one.filled })}
                    >
                        {t("Fill")}
                    </button>
                </>
            )}
            {one?.kind === "drawing" &&
                PEN_SIZES.map((size) => (
                    <button
                        key={size}
                        type="button"
                        className={`rm-button${one.size === size ? " active" : ""}`}
                        aria-pressed={one.size === size}
                        aria-label={t("Width {n}", { n: size })}
                        onClick={() => onPatch(one.id, { size })}
                    >
                        <i className="rm-pen-size" style={{ width: size + 3, height: size + 3 }} />
                    </button>
                ))}
            {(colored || one?.kind === "quote" || one?.kind === "palette") && <span className="rm-sep" />}
            {button(t("Bring to front"), <IconToFront size={15} />, () => onOrder("front"))}
            {button(t("Send to back"), <IconToBack size={15} />, () => onOrder("back"))}
            {button(t("Duplicate"), <IconCopy size={15} />, onDuplicate)}
            {button(t("Delete"), <IconTrash size={15} />, onDelete)}
        </div>
    );
}
