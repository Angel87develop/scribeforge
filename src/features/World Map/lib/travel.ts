/// How long the journeys take, where everybody is at each moment, and what
/// does not fit in the timeline of the story.

import type { TimelineEvent } from "../../../shared/ipc";
import type { P } from "../engine/pen";
import { legWay } from "../engine/scene/journeys";
import { lengthOf } from "../engine/scene/lines";
import { momentOf, type Moment } from "./calendar";
import { perDay, toWorld } from "./distance";
import type { Journey, Stop, TravelMode, TravelRules, WorldMap } from "./model";

export interface Leg {
    from: Stop;
    to: Stop;
    /** In map units. */
    length: number;
    mode: TravelMode;
    days: number;
}

/** Without any, one goes on foot. */
const FOOT: TravelMode = { id: "foot", name: "On foot", perDay: 30, unit: "km", medium: "land" };

export const modeOf = (rules: TravelRules, id: string): TravelMode => rules.modes.find((m) => m.id === id) ?? rules.modes.find((m) => m.id === rules.usual) ?? rules.modes[0] ?? FOOT;

export function legsOf(map: WorldMap, journey: Journey, rules: TravelRules): Leg[] {
    return journey.stops.slice(1).map((to, i) => {
        const from = journey.stops[i];
        const length = lengthOf(legWay(from, to));
        const mode = modeOf(rules, to.by);
        return { from, to, length, mode, days: toWorld(map, length) / Math.max(1e-6, perDay(mode, map)) };
    });
}

/** Something that cannot be. */
export interface Trouble {
    kind: "late" | "before";
    map: string;
    journey: string | null;
    /** Sheet of the character; null for a journey without any. */
    who: string | null;
    from: TimelineEvent;
    to: TimelineEvent;
    /** Days. */
    needed: number;
    given: number;
    mode: TravelMode;
    /** In the unit of the map. */
    distance: number;
}

interface Dated {
    event: TimelineEvent;
    at: Moment;
}

function dated(events: readonly TimelineEvent[], rules: TravelRules): Map<string, Dated> {
    const out = new Map<string, Dated>();
    for (const event of events) {
        const at = momentOf(event.date, event.time, rules.calendar);
        if (at) out.set(event.id, { event, at });
    }
    return out;
}

const SLACK = 1 / 48;

function compare(a: Dated, b: Dated, needed: number): { kind: Trouble["kind"]; given: number } | null {
    if (a.at.yearless !== b.at.yearless) return null;
    // The most there can be: leaving as early and arriving as late as the
    // dates allow.
    const given = b.at.to - a.at.from;
    if (b.at.to < a.at.from - SLACK) return { kind: "before", given };
    return needed > given + SLACK ? { kind: "late", given } : null;
}

/** The journeys of a map against the dates of the events at their stops. */
export function checkJourney(map: WorldMap, journey: Journey, events: readonly TimelineEvent[], rules: TravelRules): Trouble[] {
    const when = dated(events, rules);
    const legs = legsOf(map, journey, rules);
    const out: Trouble[] = [];
    let last: { stop: number; event: Dated } | null = null;
    journey.stops.forEach((stop, i) => {
        const here = stop.event ? when.get(stop.event) : undefined;
        if (!here) return;
        if (last) {
            const between = legs.slice(last.stop, i);
            const needed = between.reduce((sum, leg) => sum + leg.days, 0) + journey.stops.slice(last.stop, i).reduce((sum, s) => sum + s.wait, 0);
            const wrong = compare(last.event, here, needed);
            if (wrong) out.push({ ...wrong, map: map.id, journey: journey.id, who: journey.who[0] ?? null, from: last.event.event, to: here.event, needed, mode: between[0].mode, distance: toWorld(map, between.reduce((sum, leg) => sum + leg.length, 0)) });
        }
        last = { stop: i, event: here };
    });
    return out;
}

/** Where a place is on each map: its pin, or the one of the place whose
 *  inside shows it. */
function whereIs(maps: readonly WorldMap[], place: string, depth = 0): Map<string, P> {
    const out = new Map<string, P>();
    for (const map of maps) {
        const pin = map.pins.find((p) => p.place === place);
        if (!pin) continue;
        out.set(map.id, [pin.x, pin.y]);
        if (map.place && map.place !== place && depth < 6) for (const [id, at] of whereIs(maps, map.place, depth + 1)) if (!out.has(id)) out.set(id, at);
    }
    return out;
}

/** The same character in two places with too little time in between. Goes by
 *  the straight line: no way is shorter. */
function checkCharacters(maps: readonly WorldMap[], events: readonly TimelineEvent[], rules: TravelRules): Trouble[] {
    const when = dated(events, rules);
    const mode = modeOf(rules, rules.usual);
    const drawn = new Set<string>();
    for (const map of maps)
        for (const journey of map.journeys) {
            const stops = journey.stops.filter((s) => s.event && when.has(s.event));
            for (let i = 1; i < stops.length; i++) for (const who of journey.who) drawn.add(`${who}|${stops[i - 1].event}|${stops[i].event}`);
        }
    const people = new Set(events.flatMap((e) => e.characters));
    const out: Trouble[] = [];
    for (const who of people) {
        const list = events
            .filter((e) => e.characters.includes(who) && e.place && when.has(e.id))
            .map((e) => when.get(e.id)!)
            .sort((a, b) => a.at.from - b.at.from || a.at.to - b.at.to);
        for (let i = 1; i < list.length; i++) {
            const [a, b] = [list[i - 1], list[i]];
            if (a.event.place === b.event.place || drawn.has(`${who}|${a.event.id}|${b.event.id}`)) continue;
            const from = whereIs(maps, a.event.place!);
            const to = whereIs(maps, b.event.place!);
            let far = { distance: 0, needed: 0, map: "" };
            for (const map of maps) {
                const [p, q] = [from.get(map.id), to.get(map.id)];
                if (!p || !q || !map.across) continue;
                const distance = toWorld(map, Math.hypot(p[0] - q[0], p[1] - q[1]));
                const needed = distance / Math.max(1e-6, perDay(mode, map));
                if (needed > far.needed) far = { distance, needed, map: map.id };
            }
            if (!far.map) continue;
            const wrong = compare(a, b, far.needed);
            if (wrong) out.push({ ...wrong, ...far, journey: null, who, from: a.event, to: b.event, mode });
        }
    }
    return out;
}

/** Everything that does not fit, in the order of the story. */
export function checkStory(maps: readonly WorldMap[], events: readonly TimelineEvent[], rules: TravelRules): Trouble[] {
    const journeys = maps.flatMap((map) => map.journeys.flatMap((journey) => checkJourney(map, journey, events, rules)));
    const order = new Map(events.map((e, i) => [e.id, i]));
    return [...journeys, ...checkCharacters(maps, events, rules)].sort((a, b) => order.get(a.from.id)! - order.get(b.from.id)!);
}

// ---- Where everybody is ------------------------------------------------------

/** A stretch of the life of someone on a map. */
interface Walk {
    from: number;
    to: number;
    way: P[];
}

export interface Track {
    /** Sheet of the character, or the journey when nobody is named. */
    id: string;
    journey: string | null;
    walks: Walk[];
}

const middle = (m: Moment) => Math.min((m.from + m.to) / 2, m.from + 0.5);

/** When each stop of a journey is reached and left. The ones without a date
 *  share the time between the ones that have it. */
function schedule(map: WorldMap, journey: Journey, when: Map<string, Dated>, rules: TravelRules): { arrive: number; leave: number }[] | null {
    const { stops } = journey;
    const legs = legsOf(map, journey, rules);
    const known = stops.map((s) => (s.event ? when.get(s.event) : undefined)).map((d) => (d ? middle(d.at) : null));
    const anchors = known.flatMap((v, i) => (v === null ? [] : [i]));
    if (!anchors.length) return null;
    const times = stops.map(() => ({ arrive: 0, leave: 0 }));
    for (let k = 0; k < anchors.length; k++) {
        const i = anchors[k];
        times[i] = { arrive: known[i]!, leave: known[i]! + stops[i].wait };
        const next = anchors[k + 1];
        if (next === undefined) continue;
        const spend = legs.slice(i, next).reduce((sum, leg) => sum + leg.days, 0) + stops.slice(i, next).reduce((sum, s) => sum + s.wait, 0);
        const room = Math.max(0, known[next]! - known[i]!);
        // In a hurry when it does not fit; otherwise it leaves later.
        const pace = spend > 0 ? Math.min(1, room / spend) : 0;
        let at = known[next]! - legs.slice(i, next).reduce((sum, leg) => sum + leg.days * pace, 0) - stops.slice(i + 1, next).reduce((sum, s) => sum + s.wait * pace, 0);
        times[i].leave = Math.max(times[i].arrive, at);
        at = times[i].leave;
        for (let j = i + 1; j < next; j++) {
            const arrive = at + legs[j - 1].days * pace;
            times[j] = { arrive, leave: arrive + stops[j].wait * pace };
            at = times[j].leave;
        }
    }
    for (let i = anchors[0] - 1; i >= 0; i--) {
        const leave = times[i + 1].arrive - legs[i].days;
        times[i] = { arrive: leave - stops[i].wait, leave };
    }
    for (let i = anchors[anchors.length - 1] + 1; i < stops.length; i++) {
        const arrive = times[i - 1].leave + legs[i - 1].days;
        times[i] = { arrive, leave: arrive + stops[i].wait };
    }
    return times;
}

/** The life of each character on a map, from its journeys and from the places
 *  of its events. */
export function tracksOf(maps: readonly WorldMap[], map: WorldMap, events: readonly TimelineEvent[], rules: TravelRules): Track[] {
    const when = dated(events, rules);
    const tracks = new Map<string, Track>();
    const add = (id: string, journey: string | null, walk: Walk) => {
        if (!tracks.has(id)) tracks.set(id, { id, journey, walks: [] });
        const track = tracks.get(id)!;
        track.journey ??= journey;
        track.walks.push(walk);
    };
    for (const journey of map.journeys) {
        const times = schedule(map, journey, when, rules);
        if (!times) continue;
        const who = journey.who.length ? journey.who : [journey.id];
        journey.stops.forEach((stop, i) => {
            for (const id of who) {
                if (i) add(id, journey.id, { from: times[i - 1].leave, to: times[i].arrive, way: legWay(journey.stops[i - 1], stop) });
                add(id, journey.id, { from: times[i].arrive, to: times[i].leave, way: [[stop.x, stop.y]] });
            }
        });
    }
    const spots = new Map<string, P | undefined>();
    for (const { event, at } of when.values()) {
        if (!event.place || !event.characters.length) continue;
        if (!spots.has(event.place)) spots.set(event.place, whereIs(maps, event.place).get(map.id));
        const spot = spots.get(event.place);
        if (spot) for (const who of event.characters) add(who, null, { from: middle(at), to: middle(at), way: [spot] });
    }
    for (const track of tracks.values()) track.walks.sort((a, b) => a.from - b.from || a.to - b.to);
    return [...tracks.values()];
}

export function spanOf(tracks: readonly Track[]): { from: number; to: number } | null {
    const walks = tracks.flatMap((t) => t.walks);
    if (!walks.length) return null;
    const from = Math.min(...walks.map((w) => w.from));
    const to = Math.max(...walks.map((w) => w.to));
    return to - from > 0.01 ? { from, to } : null;
}

/** Where someone is; null before they appear. */
export function placeAt({ walks }: Track, time: number): P | null {
    let now: Walk | null = null;
    for (const walk of walks) {
        if (walk.from > time + 1e-6) break;
        // A stay does not hide the way that goes on.
        if (!now || walk.to >= now.to || time > now.to) now = walk;
    }
    if (!now) return null;
    const { way, from, to } = now;
    if (way.length < 2 || to <= from) return way[way.length - 1];
    let left = lengthOf(way) * Math.min(1, (time - from) / (to - from));
    for (let i = 1; i < way.length; i++) {
        const [a, b] = [way[i - 1], way[i]];
        const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (left <= d && d > 0) return [a[0] + ((b[0] - a[0]) * left) / d, a[1] + ((b[1] - a[1]) * left) / d];
        left -= d;
    }
    return way[way.length - 1];
}
