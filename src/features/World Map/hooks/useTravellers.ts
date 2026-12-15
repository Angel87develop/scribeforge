/// Moves the characters over the map at a moment of the story.

import { useEffect, useMemo, useRef, useState } from "react";
import { api, type CharacterDto, type TimelineEvent } from "../../../shared/ipc";
import { clampView, relativeSize } from "../../Characters/lib/portrait";
import type { MapEditor } from "../editor/MapEditor";
import type { Traveller } from "../engine/scene/journeys";
import { toBitmap } from "../lib/assets";
import { momentOf } from "../lib/calendar";
import type { Calendar, TravelRules, WorldMap } from "../lib/model";
import { placeAt, spanOf, tracksOf } from "../lib/travel";

const FACE = 160;

/** The circle of a character as it was framed, without what is out of it. */
async function faceOf({ portrait }: CharacterDto): Promise<ImageBitmap> {
    const whole = await toBitmap(await api.getCharacterPortrait(portrait!.id));
    const aspect = whole.width / whole.height;
    const { x, y, zoom } = clampView(aspect, portrait!);
    const side = whole.width / relativeSize(aspect, zoom).w;
    const face = await createImageBitmap(whole, x * whole.width - side / 2, y * whole.height - side / 2, side, side, { resizeWidth: FACE, resizeHeight: FACE, resizeQuality: "high" });
    whole.close();
    return face;
}

interface Options {
    maps: readonly WorldMap[];
    events: readonly TimelineEvent[];
    characters: readonly CharacterDto[];
    rules: TravelRules;
    /** False while the bar is closed: nobody is shown. */
    on: boolean;
}

export function useTravellers(editor: MapEditor, { maps, events, characters, rules, on }: Options) {
    const { map } = editor;
    const tracks = useMemo(() => tracksOf(maps.map((m) => (m.id === map.id ? map : m)), map, events, rules), [maps, map, events, rules]);
    const span = useMemo(() => spanOf(tracks), [tracks]);
    const yearless = useMemo(() => isYearless(events, rules.calendar), [events, rules.calendar]);
    const [time, setTime] = useState<number | null>(null);
    const [faces, setFaces] = useState<ReadonlyMap<string, ImageBitmap>>(new Map());
    const asked = useRef(new Set<string>());

    useEffect(() => {
        if (!on) return;
        for (const character of characters) {
            const key = character.portrait && `${character.id}${JSON.stringify(character.portrait)}`;
            if (!key || asked.current.has(key)) continue;
            asked.current.add(key);
            // Without its picture, its initial is drawn.
            faceOf(character)
                .then((face) => setFaces((old) => new Map(old).set(character.id, face)))
                .catch(() => undefined);
        }
    }, [on, characters]);

    const now = span && Math.min(span.to, Math.max(span.from, time ?? span.from));
    useEffect(() => {
        if (!on || now === null) return editor.setTravellers([]);
        const list: Traveller[] = [];
        for (const track of tracks) {
            const at = placeAt(track, now);
            const who = characters.find((c) => c.id === track.id);
            const journey = map.journeys.find((j) => j.id === track.journey);
            if (!at || (!who && !journey)) continue;
            list.push({ x: at[0], y: at[1], name: who?.name ?? journey!.name, color: who?.color || journey?.color || "#b8442f", picture: faces.get(track.id) ?? null });
        }
        editor.setTravellers(list);
    }, [editor, on, now, tracks, characters, faces, map]);
    useEffect(() => () => editor.setTravellers([]), [editor]);

    return { span, time: now, setTime, yearless };
}

function isYearless(events: readonly TimelineEvent[], calendar: Calendar): boolean {
    for (const e of events) {
        const moment = momentOf(e.date, e.time, calendar);
        if (moment) return moment.yearless;
    }
    return true;
}
