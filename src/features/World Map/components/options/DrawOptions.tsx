/// Options of the lines, the names, the rubber and the ruler.

import { t } from "../../../../shared/i18n";
import { lengthOf } from "../../engine/scene/lines";
import type { Settings } from "../../editor/settings";
import { useEditor } from "../../hooks/useEditor";
import { cellCount, cellsIn, perDay, shortDistance, shortNumber, toWorld } from "../../lib/distance";
import type { MapLabel } from "../../lib/model";
import { FONTS, LINE_KINDS } from "../../lib/names";
import { Colors, Field, Hint, percent, Section, Slider, Toggle } from "../controls";

export function LineOptions() {
    const editor = useEditor();
    const { kind, width, color, straight } = editor.settings.lines;
    const set = (patch: Partial<Settings["lines"]>) => editor.set("lines", patch);
    return (
        <>
            <Section>
                <div className="wm-kinds" role="radiogroup" aria-label={t("Kind of line")}>
                    {LINE_KINDS.map(({ id, name }) => (
                        <button key={id} type="button" role="radio" aria-checked={id === kind} onClick={() => set({ kind: id })}>
                            <i className={`wm-line ${id}`} />
                            {t(name)}
                        </button>
                    ))}
                </div>
            </Section>
            <Section>
                <Slider label={t("Width")} value={width[kind]} min={2} max={60} step={0.5} curve onChange={(value) => set({ width: { ...width, [kind]: value } })} />
                <Colors label={t("Colour")} value={color} onChange={(value) => set({ color: value })} />
                <Toggle label={t("With corners")} value={straight} onChange={(value) => set({ straight: value })} />
            </Section>
            <Hint>
                {kind === "region"
                    ? t("Draw the border with the button down, or click point by point and finish with a double click.")
                    : t("Draw with the button down, or click point by point and finish with a double click or Enter. Rivers start at their source.")}
            </Hint>
        </>
    );
}

/** The same controls for the next name and for the ones that are selected. */
export function Lettering({ value, onChange }: { value: Omit<MapLabel, "id" | "text" | "x" | "y" | "turn">; onChange: (patch: Partial<MapLabel>) => void }) {
    return (
        <>
            <Field label={t("Typeface")}>
                <select value={value.font} onChange={(e) => onChange({ font: e.target.value })}>
                    {FONTS.map((font) => (
                        <option key={font} value={font} style={{ fontFamily: font || undefined }}>
                            {font || t("The one of the style")}
                        </option>
                    ))}
                </select>
            </Field>
            <div className="wm-row">
                {([["bold", "B", t("Bold")], ["italic", "I", t("Italic")], ["caps", "AA", t("Capitals")]] as const).map(([key, sign, name]) => (
                    <button key={key} type="button" className={`wm-chip ${key}`} aria-pressed={value[key]} title={name} aria-label={name} onClick={() => onChange({ [key]: !value[key] })}>
                        {sign}
                    </button>
                ))}
            </div>
            <Slider label={t("Size")} value={value.size} min={10} max={400} curve onChange={(size) => onChange({ size })} />
            <Slider label={t("Curve")} value={value.bend} min={-1} max={1} step={0.01} show={percent} onChange={(bend) => onChange({ bend: Math.abs(bend) < 0.04 ? 0 : bend })} />
            <Slider label={t("Spacing")} value={value.spacing} min={-5} max={80} onChange={(spacing) => onChange({ spacing })} />
            <Colors label={t("Colour")} value={value.color} onChange={(color) => onChange({ color })} />
        </>
    );
}

export function TextOptions() {
    const editor = useEditor();
    return (
        <>
            <Section>
                <Lettering value={editor.settings.text} onChange={(patch) => editor.set("text", patch)} />
            </Section>
            <Hint>{t("Click on the map to write there. Drag a name to move it.")}</Hint>
        </>
    );
}

export function EraserOptions() {
    const editor = useEditor();
    const { size, things, lines, labels } = editor.settings.eraser;
    const set = (patch: Partial<Settings["eraser"]>) => editor.set("eraser", patch);
    return (
        <>
            <Section>
                <Slider label={t("Size")} value={size} min={20} max={1200} curve onChange={(value) => set({ size: value })} />
                <Toggle label={t("Stamps")} value={things} onChange={(value) => set({ things: value })} />
                <Toggle label={t("Rivers, roads and borders")} value={lines} onChange={(value) => set({ lines: value })} />
                <Toggle label={t("Names")} value={labels} onChange={(value) => set({ labels: value })} />
            </Section>
            <Hint>{t("The land is taken away with its own tool.")}</Hint>
        </>
    );
}

export function RulerOptions() {
    const editor = useEditor();
    const { measured, map, modes, language } = editor;
    const length = lengthOf(measured);
    const cells = cellsIn(map, length);
    return (
        <>
            {measured.length > 1 ? (
                <Section>
                    <p className="wm-measure">{shortDistance(map, length, language)}</p>
                    {cells !== null && <p className="wm-cells">{cellCount(map.look.grid, cells, language)}</p>}
                    <table className="wm-days">
                        <tbody>
                            {modes.map((mode) => {
                                const days = toWorld(map, length) / perDay(mode, map);
                                return (
                                    <tr key={mode.id}>
                                        <th scope="row">{t(mode.name)}</th>
                                        <td>{days < 1 ? t("{n} h", { n: shortNumber(days * 24, language) }) : t("{n} days", { n: shortNumber(days, language) })}</td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </Section>
            ) : null}
            <Hint>{t("Click on two or more points to know how far they are and how long it takes to get there. Escape starts again.")}</Hint>
        </>
    );
}
