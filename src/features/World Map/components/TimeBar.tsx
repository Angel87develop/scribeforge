/// Goes through the days of the story while the characters move on the map.

import { useEffect, useState, type CSSProperties } from "react";
import { getLanguage, t } from "../../../shared/i18n";
import { IconClock, IconClose } from "../../../shared/ui/Icons";
import { useEditor } from "../hooks/useEditor";
import { useTravellers } from "../hooks/useTravellers";
import { momentOf } from "../lib/calendar";
import { dayName } from "../lib/words";
import { useStory } from "./story";

/** How long the whole story lasts when it is played. */
const PLAY_MS = 14000;
/** What the bar of the zoom takes at the right. */
const ZOOM_BAR = 166;

export function TimeBar() {
    const editor = useEditor();
    const { maps, events, characters, rules } = useStory();
    const [on, setOn] = useState(false);
    const [playing, setPlaying] = useState(false);
    const { span, time, setTime, yearless } = useTravellers(editor, { maps, events, characters, rules, on });

    useEffect(() => {
        if (!playing || !span || !on) return;
        let frame = 0;
        let last = performance.now();
        let at = Math.max(span.from, time ?? span.from);
        const step = (now: number) => {
            at += ((now - last) / PLAY_MS) * (span.to - span.from);
            last = now;
            setTime(Math.min(span.to, at));
            if (at >= span.to) return setPlaying(false);
            frame = requestAnimationFrame(step);
        };
        frame = requestAnimationFrame(step);
        return () => cancelAnimationFrame(frame);
    }, [playing, span, on]); // eslint-disable-line react-hooks/exhaustive-deps

    if (!span || time === null) return null;
    // In what the panels leave free.
    const { insets, size } = editor;
    const right = Math.max(insets.right, ZOOM_BAR);
    const room = size.w - insets.left - right - 16;
    const middle = (insets.left + size.w - right) / 2;
    if (!on)
        return (
            <button type="button" className="rm-float wm-time-open" style={{ left: middle }} onClick={() => setOn(true)}>
                <IconClock size={14} /> {t("See the story move")}
            </button>
        );
    const at = (time - span.from) / (span.to - span.from);
    const dated = events.flatMap((event) => {
        const moment = momentOf(event.date, event.time, rules.calendar);
        return moment ? [{ event, moment }] : [];
    });
    const happens = dated.filter(({ moment: m }) => m.from <= time && time < Math.max(m.to, m.from + 1)).map(({ event }) => event.title);
    const play = () => {
        if (!playing && at >= 1) setTime(span.from);
        setPlaying(!playing);
    };
    return (
        <div className="rm-float wm-time" style={{ left: middle, width: Math.min(620, room) }}>
            <button type="button" className="wm-play" aria-label={playing ? t("Pause") : t("Play")} title={playing ? t("Pause") : t("Play")} onClick={play}>
                <svg viewBox="0 0 16 16" width="14" height="14" fill="currentColor" aria-hidden="true">
                    <path d={playing ? "M4 3h3v10H4zM9 3h3v10H9z" : "M5 2.5v11l8.5-5.5z"} />
                </svg>
            </button>
            <div className="wm-time-line">
                <p>
                    <b>{dayName(time, rules.calendar, yearless, getLanguage())}</b>
                    <span>{happens.filter(Boolean).join(" · ")}</span>
                </p>
                <span className="wm-slider">
                    <input
                        type="range"
                        min={0}
                        max={2000}
                        value={Math.round(at * 2000)}
                        aria-label={t("Day of the story")}
                        style={{ "--at": `${at * 100}%` } as CSSProperties}
                        onChange={(e) => {
                            setPlaying(false);
                            setTime(span.from + (+e.target.value / 2000) * (span.to - span.from));
                        }}
                    />
                    {dated.map(({ event, moment }) => {
                        const k = (Math.min((moment.from + moment.to) / 2, moment.from + 0.5) - span.from) / (span.to - span.from);
                        return k >= 0 && k <= 1 ? <i key={event.id} style={{ left: `${k * 100}%`, background: event.color || undefined }} /> : null;
                    })}
                </span>
            </div>
            <button type="button" className="wm-icon" title={t("Close")} aria-label={t("Close")} onClick={() => (setOn(false), setPlaying(false))}>
                <IconClose size={10} />
            </button>
        </div>
    );
}
