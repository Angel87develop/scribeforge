/// What belongs to the whole map: its style, its frame, how big the world is
/// and what is shown.

import { api } from "../../../shared/ipc";
import { t } from "../../../shared/i18n";
import { IconClose, IconEye, IconEyeOff, IconImage } from "../../../shared/ui/Icons";
import { LAYERS } from "../engine/scene/scene";
import { THEMES } from "../engine/themes";
import { useEditor } from "../hooks/useEditor";
import { pickPictures, readPicture, toBitmap } from "../lib/assets";
import type { MapLook, WorldMap } from "../lib/model";
import { cellCount, cellLength, measuredIn, perDay, roundLength, tidy, unitIn, withCell, withWidth } from "../lib/distance";
import { FRAMES, GRIDS, LAYER_NAMES, MARKS, SCALE_BARS } from "../lib/names";
import { Field, Hint, percent, Section, Slider, Toggle } from "./controls";
import { Length, SystemChoice } from "./Scale";
import { IconDice } from "./icons";

export function ThemePicker({ value, onChange }: { value: string; onChange: (id: string) => void }) {
    return (
        <div className="wm-themes" role="radiogroup" aria-label={t("Style")}>
            {THEMES.map((theme) => (
                <button key={theme.id} type="button" role="radio" aria-checked={theme.id === value} onClick={() => onChange(theme.id)}>
                    <i style={{ background: `linear-gradient(128deg, ${theme.land[0][1]} 0 46%, ${theme.coast} 46% 50%, ${theme.sea[0]} 50% 62%, ${theme.sea[2]} 100%)` }} />
                    {t(theme.name)}
                </button>
            ))}
        </div>
    );
}

const Pick = <T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { id: T; name: string }[]; onChange: (id: T) => void }) => (
    <Field label={label}>
        <select value={value} onChange={(e) => onChange(e.target.value as T)}>
            {options.map(({ id, name }) => (
                <option key={id} value={id}>
                    {t(name)}
                </option>
            ))}
        </select>
    </Field>
);

export function MapPanel({ onClose, onError }: { onClose: () => void; onError: (message: string) => void }) {
    const editor = useEditor();
    const { map, readOnly } = editor;
    const { look, backdrop } = map;
    const patch = (value: Partial<WorldMap>, group?: string) => editor.change((m) => ({ ...m, ...value }), group);
    const style = (value: Partial<MapLook>, group?: string) => editor.change((m) => ({ ...m, look: { ...m.look, ...value } }), group);
    const scaled = map.across > 0;
    const grid = (kind: MapLook["grid"]) => {
        // The first grid of a map with a scale: cells of a round length.
        const fresh = kind !== "none" && scaled && !(look.gridLength > 0);
        patch({ look: { ...(fresh ? withCell(map, roundLength(map.across / 20)) : look), grid: kind } });
    };

    async function chooseBackdrop() {
        const [file] = await pickPictures(false);
        if (!file) return;
        try {
            const { url } = await readPicture(file, 6000);
            const asset = await api.addTextImage(url);
            editor.pictures.set(asset, await toBitmap(url));
            patch({ backdrop: { asset, opacity: 0.5, alone: false } });
        } catch {
            onError(t("The picture could not be read."));
        }
    }

    return (
        <aside className="wm-panel wm-right">
            <header>
                <h2>{t("Style of the map")}</h2>
                <button type="button" className="wm-icon" title={t("Close")} aria-label={t("Close")} onClick={onClose}>
                    <IconClose size={12} />
                </button>
            </header>
            <div className="wm-body">
                <Section title={t("What is shown")}>
                    <div className="wm-layers">
                        {LAYERS.map((id) => {
                            const off = map.hidden.includes(id);
                            return (
                                <button key={id} type="button" aria-pressed={!off} onClick={() => patch({ hidden: off ? map.hidden.filter((x) => x !== id) : [...map.hidden, id] })}>
                                    {off ? <IconEyeOff size={14} /> : <IconEye size={14} />}
                                    {t(LAYER_NAMES[id])}
                                </button>
                            );
                        })}
                    </div>
                </Section>
                {!readOnly && (
                    <>
                        <Section title={t("Style")}>
                            <ThemePicker value={look.style} onChange={(id) => style({ style: id })} />
                        </Section>
                        <Section title={t("Size of the world")}>
                            <SystemChoice unit={map.unit} onChange={(system) => patch(measuredIn(map, unitIn(system, map.unit)))} />
                            <Length label={t("The map is, across")} value={map.across} unit={map.unit} onValue={(across) => patch(withWidth(map, across), "across")} onUnit={(unit) => patch(measuredIn(map, unit))} />
                            <Pick label={t("Grid")} value={look.grid} options={GRIDS} onChange={grid} />
                            {look.grid !== "none" && (scaled ? <Cells /> : <Slider label={t("Size of the grid")} value={look.gridSize} min={40} max={800} step={5} curve onChange={(gridSize) => style({ gridSize }, "gridSize")} />)}
                            <Pick label={t("Scale bar")} value={look.scaleBar} options={SCALE_BARS} onChange={(scaleBar) => style({ scaleBar })} />
                            {scaled && look.grid !== "none" && look.scaleBar !== "none" && (
                                <Toggle label={look.grid === "hex" ? t("Write on the scale how long a hex is") : t("Write on the scale how long a square is")} value={look.gridNote} onChange={(gridNote) => style({ gridNote })} />
                            )}
                        </Section>
                        <Section title={t("Finish")}>
                            <Pick label={t("Frame")} value={look.frame} options={FRAMES} onChange={(frame) => style({ frame })} />
                            <Pick label={t("Marks on the water")} value={look.marks} options={MARKS} onChange={(marks) => style({ marks })} />
                            <Slider label={t("Detail of the coast")} value={look.rough} min={0} max={1} step={0.01} show={percent} onChange={(rough) => style({ rough }, "rough")} />
                            <Toggle label={t("Torn edges")} value={look.torn} onChange={(torn) => style({ torn })} />
                            <button type="button" className="wm-wide" onClick={() => style({ seed: 1 + Math.floor(Math.random() * 9999) })}>
                                <IconDice size={15} /> {t("Another grain for the ground")}
                            </button>
                        </Section>
                        <Section title={t("A map of yours")}>
                            {backdrop ? (
                                <>
                                    <Toggle label={t("It is the map (nothing is drawn under it)")} value={backdrop.alone} onChange={(alone) => patch({ backdrop: { ...backdrop, alone } })} />
                                    {!backdrop.alone && <Slider label={t("Opacity")} value={backdrop.opacity} min={0.05} max={1} step={0.01} show={percent} onChange={(opacity) => patch({ backdrop: { ...backdrop, opacity } }, "backdrop")} />}
                                    <button type="button" className="wm-wide" onClick={() => patch({ backdrop: null })}>
                                        {t("Take it away")}
                                    </button>
                                </>
                            ) : (
                                <button type="button" className="wm-wide" onClick={() => void chooseBackdrop()}>
                                    <IconImage size={15} /> {t("Trace over a picture…")}
                                </button>
                            )}
                        </Section>
                    </>
                )}
            </div>
        </aside>
    );
}

/** How long a cell is, how many fit across, and how many are crossed in a
 *  day. */
function Cells() {
    const editor = useEditor();
    const { map, modes, language } = editor;
    const { grid, gridLength } = map.look;
    const hex = grid === "hex";
    const cell = cellLength(map);
    const patch = (value: Partial<WorldMap>, group: string) => editor.change((m) => ({ ...m, ...value }), group);
    return (
        <>
            <Length label={hex ? t("Each hex measures") : t("Each square measures")} value={gridLength} unit={map.unit} onValue={(length) => length > 0 && patch({ look: withCell(map, length) }, "gridLength")} />
            {cell > 0 && (
                <>
                    <Field label={hex ? t("The map is, in hexes") : t("The map is, in squares")}>
                        <input type="number" min={1} step="any" value={Math.round((map.across / cell) * 100) / 100} onChange={(e) => +e.target.value > 0 && patch(withWidth(map, tidy(+e.target.value * cell)), "across")} />
                    </Field>
                    <Hint>{t("In a day:")}</Hint>
                    <table className="wm-days">
                        <tbody>
                            {modes.map((mode) => (
                                <tr key={mode.id}>
                                    <th scope="row">{t(mode.name)}</th>
                                    <td>{cellCount(grid, perDay(mode, map) / cell, language)}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </>
            )}
        </>
    );
}
