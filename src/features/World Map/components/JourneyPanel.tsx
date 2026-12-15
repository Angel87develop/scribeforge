/// The journey that is being looked at: who goes, where they stop, and how
/// long it all takes.

import { t } from "../../../shared/i18n";
import { IconClose, IconPlus, IconTrash } from "../../../shared/ui/Icons";
import { CharacterAvatar } from "../../Characters/components/CharacterAvatar";
import { useEditor } from "../hooks/useEditor";
import { shortDistance } from "../lib/distance";
import * as trips from "../lib/journeys";
import type { Journey, Stop } from "../lib/model";
import { legsOf, type Leg } from "../lib/travel";
import { shortTime, tell } from "../lib/words";
import { Field, Section } from "./controls";
import { useStory } from "./story";

export function JourneyPanel() {
    const editor = useEditor();
    const { rules, characters, troubles } = useStory();
    const { map, readOnly, language } = editor;
    const journey = map.journeys.find((j) => j.id === editor.journey);
    if (!journey) return null;
    const patch = (value: Partial<Journey>, group?: string) => editor.change((m) => trips.patchJourney(m, journey.id, value), group);
    const legs = legsOf(map, journey, rules);
    const days = legs.reduce((sum, leg) => sum + leg.days, 0) + journey.stops.reduce((sum, s) => sum + s.wait, 0);
    const length = legs.reduce((sum, leg) => sum + leg.length, 0);
    const wrong = troubles.filter((x) => x.journey === journey.id);
    const rest = characters.filter((c) => !journey.who.includes(c.id));

    return (
        <aside className="wm-panel wm-right">
            <header>
                <label className="wm-dot" style={{ background: journey.color }} title={t("Colour")}>
                    {!readOnly && <input type="color" aria-label={t("Colour")} value={journey.color} onChange={(e) => patch({ color: e.target.value }, "journey.color")} />}
                </label>
                <input
                    type="text"
                    className="wm-title"
                    value={journey.name}
                    readOnly={readOnly}
                    aria-label={t("Name")}
                    placeholder={t("Journey without a name")}
                    onChange={(e) => patch({ name: e.target.value }, "journey.name")}
                />
                {!readOnly && (
                    <button
                        type="button"
                        className="wm-icon"
                        title={t("Delete journey")}
                        aria-label={t("Delete journey")}
                        onClick={() => {
                            editor.change((m) => trips.removeJourney(m, journey.id));
                            editor.follow(null);
                        }}
                    >
                        <IconTrash size={15} />
                    </button>
                )}
            </header>
            <div className="wm-body">
                <p className="wm-total">
                    <b>{shortTime(days, language)}</b> · {shortDistance(map, length, language)}
                </p>
                <Section title={t("Who travels")}>
                    <div className="wm-who">
                        {characters
                            .filter((c) => journey.who.includes(c.id))
                            .map((c) => (
                                <span key={c.id}>
                                    <CharacterAvatar character={c} size={22} />
                                    {c.name}
                                    {!readOnly && (
                                        <button type="button" title={t("Take away")} aria-label={t("Take away {name}", { name: c.name })} onClick={() => patch({ who: journey.who.filter((id) => id !== c.id) })}>
                                            <IconClose size={8} />
                                        </button>
                                    )}
                                </span>
                            ))}
                        {!readOnly && rest.length > 0 && (
                            <label className="add">
                                <IconPlus size={11} /> {t("Add")}
                                <select value="" aria-label={t("Add a character")} onChange={(e) => e.target.value && patch({ who: [...journey.who, e.target.value] })}>
                                    <option value="" />
                                    {rest.map((c) => (
                                        <option key={c.id} value={c.id}>
                                            {c.name}
                                        </option>
                                    ))}
                                </select>
                            </label>
                        )}
                        {!characters.length && <p className="wm-hint">{t("The book has no characters yet.")}</p>}
                    </div>
                </Section>
                {wrong.length > 0 && (
                    <ul className="wm-troubles">
                        {wrong.map((trouble, i) => (
                            <li key={i}>{tell(trouble, map.unit, language)}</li>
                        ))}
                    </ul>
                )}
                <ol className="wm-stops">
                    {journey.stops.map((stop, i) => (
                        <StopFields key={stop.id} journey={journey} stop={stop} index={i} leg={legs[i - 1]} late={wrong.some((x) => x.to.id === stop.event)} />
                    ))}
                </ol>
            </div>
        </aside>
    );
}

interface StopProps {
    journey: Journey;
    stop: Stop;
    index: number;
    /** The road that arrives to it. */
    leg: Leg | undefined;
    late: boolean;
}

function StopFields({ journey, stop, index, leg, late }: StopProps) {
    const editor = useEditor();
    const { rules, events } = useStory();
    const { map, readOnly, language, places } = editor;
    const open = editor.stop === stop.id;
    const patch = (value: Partial<Stop>, group?: string) => editor.change((m) => trips.patchStop(m, journey.id, stop.id, value), group);
    const event = events.find((e) => e.id === stop.event);
    const toggle = () => {
        editor.follow(journey.id, open ? null : stop.id);
        if (!open) editor.goTo(stop.x, stop.y, editor.view.scale);
    };
    return (
        <li className={open ? "open" : undefined}>
            {leg && (
                <div className={late ? "wm-leg wrong" : "wm-leg"} style={{ borderColor: journey.color }}>
                    {readOnly ? (
                        t(leg.mode.name)
                    ) : (
                        <select value={leg.mode.id} aria-label={t("How they travel")} onChange={(e) => patch({ by: e.target.value })}>
                            {rules.modes.map((mode) => (
                                <option key={mode.id} value={mode.id}>
                                    {t(mode.name)}
                                </option>
                            ))}
                        </select>
                    )}
                    <span>
                        {shortDistance(map, leg.length, language)} · {shortTime(leg.days, language)}
                    </span>
                </div>
            )}
            <button type="button" className="wm-stop" aria-expanded={open} onClick={toggle}>
                <i style={{ background: journey.color }}>{index + 1}</i>
                <span>
                    {(stop.place && places.get(stop.place)?.title) || t("A point of the road")}
                    {event && (
                        <small>
                            {event.title || t("Untitled event")}
                            {event.date && ` · ${event.date}`}
                        </small>
                    )}
                </span>
                {stop.wait > 0 && <em>+{shortTime(stop.wait, language)}</em>}
            </button>
            {open && !readOnly && (
                <div className="wm-stop-fields">
                    <Field label={t("What happens here")}>
                        <select value={stop.event ?? ""} onChange={(e) => patch({ event: e.target.value || null })}>
                            <option value="">{t("Nothing of the timeline")}</option>
                            {events.map((e) => (
                                <option key={e.id} value={e.id}>
                                    {[e.date, e.title || t("Untitled event")].filter(Boolean).join(" · ")}
                                </option>
                            ))}
                        </select>
                    </Field>
                    <Field label={t("Days they stay")}>
                        <input type="number" min={0} step="any" value={stop.wait || ""} placeholder="0" onChange={(e) => patch({ wait: Math.max(0, +e.target.value || 0) }, "wait")} />
                    </Field>
                    <div className="wm-row">
                        <button type="button" className="wm-chip" disabled={index === 0} onClick={() => editor.change((m) => trips.moveStop(m, journey.id, index, index - 1))}>
                            {t("Earlier")}
                        </button>
                        <button type="button" className="wm-chip" disabled={index === journey.stops.length - 1} onClick={() => editor.change((m) => trips.moveStop(m, journey.id, index, index + 1))}>
                            {t("Later")}
                        </button>
                        <button
                            type="button"
                            className="wm-chip"
                            title={t("Take the stop away")}
                            aria-label={t("Take the stop away")}
                            onClick={() => {
                                editor.change((m) => trips.removeStop(m, journey.id, stop.id));
                                editor.follow(journey.id);
                            }}
                        >
                            <IconTrash size={13} />
                        </button>
                    </div>
                </div>
            )}
        </li>
    );
}
