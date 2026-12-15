/// The journeys of the map, and what does not fit in the story.

import { t } from "../../../../shared/i18n";
import { IconPlus, IconSettings } from "../../../../shared/ui/Icons";
import { useEditor } from "../../hooks/useEditor";
import { legsOf, type Trouble } from "../../lib/travel";
import { shortTime, tell } from "../../lib/words";
import { Field, Hint, Section, Toggle } from "../controls";
import { useStory } from "../story";

export function JourneyOptions() {
    const editor = useEditor();
    const { rules, openRules, troubles } = useStory();
    const { map, journey, readOnly, language } = editor;
    const { by, roads } = editor.settings.journeys;

    const show = (trouble: Trouble) => {
        const found = map.journeys.find((j) => j.id === trouble.journey);
        const stop = found?.stops.find((s) => s.event === trouble.to.id);
        if (found) editor.follow(found.id, stop?.id);
        const at = stop ?? map.pins.find((p) => p.place === trouble.to.place);
        if (at) editor.goTo(at.x, at.y, editor.view.scale);
    };
    const here = troubles.filter((x) => x.map === map.id);
    return (
        <>
            <Section>
                {!readOnly && (
                    <>
                        <Field label={t("How they travel")}>
                            <select value={by} onChange={(e) => editor.set("journeys", { by: e.target.value })}>
                                {rules.modes.map((mode) => (
                                    <option key={mode.id} value={mode.id}>
                                        {t(mode.name)}
                                    </option>
                                ))}
                            </select>
                        </Field>
                        <Toggle label={t("Follow the roads and go around the obstacles")} value={roads} onChange={(value) => editor.set("journeys", { roads: value })} />
                    </>
                )}
                {map.journeys.length > 0 && (
                    <ul className="wm-journeys">
                        {map.journeys.map((item) => {
                            const days = legsOf(map, item, rules).reduce((sum, leg) => sum + leg.days, 0) + item.stops.reduce((sum, s) => sum + s.wait, 0);
                            return (
                                <li key={item.id}>
                                    <button type="button" aria-pressed={item.id === journey} className={here.some((x) => x.journey === item.id) ? "wrong" : ""} onClick={() => editor.follow(item.id === journey ? null : item.id)}>
                                        <i style={{ background: item.color }} />
                                        <span>{item.name || t("Journey without a name")}</span>
                                        <em>{shortTime(days, language)}</em>
                                    </button>
                                </li>
                            );
                        })}
                    </ul>
                )}
                {!readOnly && map.journeys.length > 0 && (
                    <button type="button" className="wm-wide" disabled={!journey} onClick={() => editor.follow(null)}>
                        <IconPlus size={13} /> {t("Another journey")}
                    </button>
                )}
            </Section>
            {here.length > 0 && (
                <Section title={t("It does not fit in the story")}>
                    <ul className="wm-troubles">
                        {here.map((trouble, i) => (
                            <li key={i}>
                                <button type="button" onClick={() => show(trouble)}>
                                    <Who trouble={trouble} />
                                    {tell(trouble, map.unit, language)}
                                </button>
                            </li>
                        ))}
                    </ul>
                </Section>
            )}
            <Section>
                <button type="button" className="wm-wide" onClick={openRules}>
                    <IconSettings size={14} /> {t("Speeds and calendar…")}
                </button>
            </Section>
            <Hint>
                {journey
                    ? t("Each click adds a stop. Drag the road to bend it, and Shift and a click put a stop after the selected one.")
                    : t("Click where the journey begins, and then on each stop. Near a place of the book it is caught by itself.")}
            </Hint>
        </>
    );
}

function Who({ trouble }: { trouble: Trouble }) {
    const { characters } = useStory();
    const name = characters.find((c) => c.id === trouble.who)?.name;
    return name ? <b>{name}. </b> : null;
}
