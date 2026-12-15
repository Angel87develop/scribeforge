/// What the printer needs to know, what is wrong, and everything that the
/// cover has, when nothing is picked.

import { t } from "../../../shared/i18n";
import { IconLock, IconTrash } from "../../../shared/ui/Icons";
import { Measure } from "../../Book View/components/Measure";
import { Section, Segment, Toggle } from "../../World Map/components/controls";
import type { ChangeCover, Inside } from "../hooks/useCover";
import { flapItems } from "../lib/applyDesign";
import { PANELS, type Cover } from "../lib/model";
import { PAPERS, printedPages, thicknessOf, type Sheet } from "../lib/sheet";
import { measures, nameOf, type Trouble } from "../lib/troubles";
import { Troubles } from "./ItemPanel";

interface Props {
    cover: Cover;
    sheet: Sheet;
    inside: Inside;
    troubles: Trouble[];
    onChange: ChangeCover;
    onPick: (id: string) => void;
    ornament: (id: string) => string;
}

/** The width of a flap when it is put. */
const FLAP = 80;

export function BookPanel({ cover, sheet, inside, troubles, onChange, onPick, ornament }: Props) {
    const set = (patch: Partial<Cover>, key?: string) => onChange((old) => ({ ...old, ...patch }), key);
    const pages = printedPages(cover, inside.pages);
    const about = measures(sheet, pages);
    const setFlaps = (on: boolean) =>
        onChange((old) => {
            if (!on) return { ...old, flaps: 0 };
            // What they had comes back; the first time they begin with a text.
            const had = old.items.some((i) => i.panel.startsWith("flap"));
            return { ...old, flaps: FLAP, items: had ? old.items : [...old.items, ...flapItems(old.items, old, FLAP, "flapFront"), ...flapItems(old.items, old, FLAP, "flapBack")] };
        });
    return (
        <>
            <header className="cv-item-head">
                <h2>{t("The sheet")}</h2>
                <p>
                    {about.pages} · {about.spine}
                    <br />
                    {about.sheet}
                </p>
            </header>
            <Troubles list={troubles} onPick={onPick} />
            <Section title={t("Pages")}>
                <Toggle label={t("The ones that the book has now: {n}", { n: inside.pages })} value={cover.pages === undefined} onChange={(own) => set({ pages: own ? undefined : pages })} />
                {cover.pages !== undefined && <Measure label={t("Pages")} unit="" value={cover.pages} min={2} max={3000} step={2} decimals={0} onChange={(n) => set({ pages: Math.round(n) }, "pages")} />}
                <label className="wm-field">
                    <span>{t("Paper inside")}</span>
                    <select value={cover.paper} onChange={(e) => set({ paper: e.target.value as Cover["paper"], thickness: thicknessOf(cover) })}>
                        {PAPERS.map(({ id, name }) => (
                            <option key={id} value={id}>
                                {t(name)}
                            </option>
                        ))}
                        <option value="own">{t("The one of my printer")}</option>
                    </select>
                </label>
                {cover.paper === "own" ? (
                    <Measure label={t("100 pages measure")} unit="mm" value={cover.thickness} min={2} max={30} step={0.1} decimals={2} onChange={(thickness) => set({ thickness }, "thickness")} />
                ) : (
                    <p className="wm-hint">{t("100 pages of it measure {n} mm. If your printer says another number, choose “The one of my printer”.", { n: thicknessOf(cover) })}</p>
                )}
            </Section>
            <Section title={t("Cut and folds")}>
                <div className="wm-field">
                    <span>{t("The spine is read")}</span>
                    <Segment
                        label={t("The spine is read")}
                        value={cover.spineUp ? "up" : "down"}
                        options={[
                            { id: "up", name: t("Upwards") },
                            { id: "down", name: t("Downwards") },
                        ]}
                        onChange={(way) => set({ spineUp: way === "up" })}
                    />
                </div>
                <Toggle label={t("With flaps")} value={cover.flaps > 0} onChange={setFlaps} />
                <div className="bk-measures">
                    <Measure label={t("Beyond the cut")} unit="mm" value={cover.bleed} min={0} max={20} step={0.5} onChange={(bleed) => set({ bleed }, "bleed")} />
                    {cover.flaps > 0 && <Measure label={t("Flap")} unit="mm" value={cover.flaps} min={40} max={150} step={1} onChange={(flaps) => set({ flaps }, "flaps")} />}
                </div>
                <Toggle label={t("Marks for cutting and folding in the PDF")} value={cover.marks} onChange={(marks) => set({ marks })} />
            </Section>
            <Section title={t("What it has")}>
                {PANELS.map(({ id, name }) => {
                    // The one on top goes first.
                    const items = cover.items.filter((i) => i.panel === id).reverse();
                    if (!items.length || !sheet.panels[id]) return null;
                    return (
                        <div key={id} className="cv-layers">
                            <h4>{t(name)}</h4>
                            {items.map((item) => (
                                <button key={item.id} type="button" onClick={() => onPick(item.id)}>
                                    <span>{nameOf(item, inside.names, ornament)}</span>
                                    {item.locked && <IconLock size={12} />}
                                </button>
                            ))}
                        </div>
                    );
                })}
            </Section>
            <button type="button" className="wm-wide cv-drop" onClick={() => onChange(null)}>
                <IconTrash size={14} /> {t("Take the whole cover away")}
            </button>
        </>
    );
}
