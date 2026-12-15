/// What can be put on the cover.

import { useState } from "react";
import { t } from "../../../shared/i18n";
import { artwork } from "../../../shared/ui/artwork";
import { IconImage } from "../../../shared/ui/Icons";
import { Section } from "../../World Map/components/controls";
import { DESIGNS, GROUPS } from "../../Scene Breaks/designs";
import { fontOf } from "../lib/fonts";
import { SHAPE_NAMES } from "../lib/troubles";
import { BARCODE, barcodeItem, pictureItem, shapeItem, textItem, type Cover, type CoverItem, type Panel } from "../lib/model";
import { lightness } from "../engine/color";
import { roomOf, type Sheet } from "../lib/sheet";

interface Props {
    cover: Cover;
    sheet: Sheet;
    fonts: readonly string[];
    /** Where it goes: the part of the sheet that is being seen. */
    panel: Panel;
    onAdd: (item: CoverItem) => void;
    onPicture: () => Promise<string | null>;
}

const SHAPES = Object.keys(SHAPE_NAMES);

/** The shapes as the buttons show them. */
const SKETCH: Record<string, string> = {
    box: "M4 6h16v12H4z",
    round: "M12 5a8 7 0 1 0 0 14a8 7 0 1 0 0-14z",
    label: "M7 6h10a3 3 0 0 0 3 3v6a3 3 0 0 0-3 3H7a3 3 0 0 0-3-3V9a3 3 0 0 0 3-3z",
    seal: "M12 4l1.6 2.3L16 5l.8 2.7 2.8.2-.8 2.7L21 12l-2.2 1.4.8 2.7-2.8.2L16 19l-2.4-1.3L12 20l-1.6-2.3L8 19l-.8-2.7-2.8-.2.8-2.7L3 12l2.2-1.4-.8-2.7 2.8-.2L8 5l2.4 1.3z",
    line: "M3 12h18",
    frame: "M4 5h16v14H4z",
    double: "M3.500 4.500h17v15h-17z M6.500 7.500h11v9h-11z",
    corners: "M4 9V5h4 M16 5h4v4 M20 15v4h-4 M8 19H4v-4",
};

export function AddPanel({ cover, sheet, fonts, panel, onAdd, onPicture }: Props) {
    const [group, setGroup] = useState(GROUPS[0].id);
    const { w, h } = roomOf(sheet, panel);
    // It has to be seen on what is behind.
    const ink = lightness(cover.ground.colors[0] ?? "#ffffff") > 0.55 ? "#1a1714" : "#ffffff";
    const place = (iw: number, ih: number) => ({ panel, x: 0, y: 0, w: iw, h: ih, color: ink });
    const add = (item: CoverItem) => onAdd({ ...item, own: true });
    const thin = panel === "spine";

    const addPicture = async () => {
        const asset = await onPicture();
        if (asset) add(pictureItem(place(Math.min(w * 0.6, 90), Math.min(h * 0.4, 70)), asset));
    };
    const addShape = (shape: string) => {
        const long = thin ? Math.min(w, 40) : w * 0.5;
        const size = shape === "line" ? [long, 3] : shape === "seal" ? [Math.min(h * 0.8, 36), Math.min(h * 0.8, 36)] : [long, thin ? h : w * 0.35];
        const line = ["line", "frame", "double", "corners"].includes(shape) ? 0.7 : undefined;
        add(shapeItem(place(size[0], size[1]), shape, { line }));
    };

    return (
        <>
            <Section title={t("Text")}>
                <button type="button" className="cv-add-text big" style={{ fontFamily: `"${fontOf("book", fonts)}"` }} onClick={() => add(textItem(place(w * 0.7, thin ? h : 24), { font: fontOf("book", fonts), size: thin ? 14 : 30 }))}>
                    {t("Big letters")}
                </button>
                <button type="button" className="cv-add-text" onClick={() => add(textItem(place(w * 0.7, thin ? h : 40), { font: fontOf("book", fonts), size: 11, align: "left", leading: 1.4 }))}>
                    {t("A paragraph, for the back or a flap")}
                </button>
            </Section>

            <Section title={t("Picture and ISBN")}>
                <div className="wm-row">
                    <button type="button" className="wm-wide" onClick={() => void addPicture()}>
                        <IconImage size={14} /> {t("Picture…")}
                    </button>
                    <button
                        type="button"
                        className="wm-wide"
                        disabled={cover.items.some((i) => i.kind === "barcode")}
                        onClick={() => onAdd(barcodeItem({ panel: "back", x: sheet.page.w / 2 - 12 - BARCODE.w / 2, y: sheet.page.h / 2 - 12 - BARCODE.h / 2, ...BARCODE, color: "#000000" }))}
                    >
                        {t("ISBN code")}
                    </button>
                </div>
            </Section>

            <Section title={t("Shapes")}>
                <div className="cv-shapes">
                    {SHAPES.map((shape) => (
                        <button key={shape} type="button" title={t(SHAPE_NAMES[shape])} aria-label={t(SHAPE_NAMES[shape])} onClick={() => addShape(shape)}>
                            <svg viewBox="0 0 24 24" width={24} height={24} aria-hidden="true" className={["box", "round", "label", "seal"].includes(shape) ? "full" : undefined}>
                                <path d={SKETCH[shape]} />
                            </svg>
                        </button>
                    ))}
                </div>
            </Section>

            <Section title={t("Ornaments")}>
                <select aria-label={t("Kind of ornament")} value={group} onChange={(e) => setGroup(e.target.value)}>
                    {GROUPS.map((g) => (
                        <option key={g.id} value={g.id}>
                            {t(g.name)}
                        </option>
                    ))}
                </select>
                <div className="cv-ornaments">
                    {DESIGNS.filter((d) => d.group === group).map((d) => {
                        const wide = Math.min(thin ? 24 : w * 0.45, (w * d.w) / 4200);
                        return (
                            <button
                                key={d.id}
                                type="button"
                                title={t(d.name)}
                                aria-label={t(d.name)}
                                dangerouslySetInnerHTML={{ __html: artwork(d) }}
                                onClick={() => add(shapeItem(place(wide, (wide * d.h) / d.w), `ornament:${d.id}`))}
                            />
                        );
                    })}
                </div>
            </Section>
        </>
    );
}
