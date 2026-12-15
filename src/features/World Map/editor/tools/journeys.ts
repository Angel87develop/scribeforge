/// Draws where the characters travel: each click is a stop, and the road
/// between two of them is found by itself or bent by hand.

import { t } from "../../../../shared/i18n";
import type { P } from "../../engine/pen";
import { findWay } from "../../engine/route";
import { legWay } from "../../engine/scene/journeys";
import { stampOf } from "../../engine/stamps";
import * as trips from "../../lib/journeys";
import type { Journey, Stop, WorldMap } from "../../lib/model";
import { distanceTo } from "../hit";
import type { MapEditor } from "../MapEditor";
import type { Tool, Touch } from "../tool";
import { knob, near, outline, path, ring } from "./marks";

const REACH = 11;

/** What is being dragged: a stop, or a bend of the road that arrives to it. */
interface Held {
    stop: string;
    bend: number | null;
    base: WorldMap;
    moved: boolean;
}

export class JourneyTool implements Tool {
    cursor = "crosshair";
    private held: Held | null = null;
    private at: P | null = null;

    constructor(private readonly editor: MapEditor) {}

    private get journey(): Journey | null {
        return this.editor.map.journeys.find((j) => j.id === this.editor.journey) ?? null;
    }

    /** The place or the town under the pointer. */
    private spot(x: number, y: number): { at: P; place: string | null } {
        const { map, pixel } = this.editor;
        let found = { at: [Math.round(x), Math.round(y)] as P, place: null as string | null };
        let least = REACH * 1.6 * pixel;
        for (const pin of map.pins) {
            const d = Math.hypot(pin.x - x, pin.y - y);
            if (d < least) (least = d), (found = { at: [pin.x, pin.y], place: pin.place });
        }
        if (!found.place)
            for (const thing of map.things) {
                const d = Math.hypot(thing.x - x, thing.y - y);
                if (d < least && stampOf(thing.stamp)?.group === "towns") (least = d), (found = { at: [thing.x, thing.y], place: null });
            }
        return found;
    }

    private road(map: WorldMap, from: Stop, to: Stop): P[] {
        const { editor } = this;
        const medium = editor.modes.find((mode) => mode.id === to.by)?.medium ?? "land";
        return findWay(editor.ground, editor.groundTurn, map, [from.x, from.y], [to.x, to.y], medium);
    }

    down(at: Touch) {
        const { editor, journey } = this;
        const { x, y } = at;
        const reach = REACH * editor.pixel;
        if (journey) {
            const stop = [...journey.stops].reverse().find((s) => near([s.x, s.y], x, y, reach));
            if (stop) {
                if (at.alt && !editor.readOnly) return this.drop(journey, stop);
                editor.follow(journey.id, stop.id);
                if (!editor.readOnly) this.held = { stop: stop.id, bend: null, base: editor.hold(), moved: false };
                return;
            }
            if (!editor.readOnly && this.grabRoad(journey, at, reach)) return;
        }
        const other = editor.map.journeys.find((j) => j !== journey && j.stops.some((s) => near([s.x, s.y], x, y, reach)));
        if (other && (editor.readOnly || !journey)) return editor.follow(other.id);
        if (!editor.readOnly) this.add(at);
    }

    /** Catches a bend of a road, or makes one where there was none. */
    private grabRoad(journey: Journey, { x, y, alt }: Touch, reach: number): boolean {
        const { editor } = this;
        const { stops } = journey;
        for (let i = 1; i < stops.length; i++) {
            const { way, id } = stops[i];
            const had = way.findIndex((p) => near(p, x, y, reach * 0.8));
            if (had >= 0) {
                if (alt) editor.change((map) => trips.patchStop(map, journey.id, id, { way: way.filter((_, k) => k !== had) }));
                else this.held = { stop: id, bend: had, base: editor.hold(), moved: false };
                return true;
            }
        }
        for (let i = 1; i < stops.length; i++) {
            if (distanceTo(legWay(stops[i - 1], stops[i]), x, y) > reach * 0.7) continue;
            const ends: P[] = [[stops[i - 1].x, stops[i - 1].y], ...stops[i].way, [stops[i].x, stops[i].y]];
            let best = 0;
            let least = Infinity;
            for (let k = 1; k < ends.length; k++) {
                const d = distanceTo([ends[k - 1], ends[k]], x, y);
                if (d < least) (least = d), (best = k - 1);
            }
            const base = editor.hold();
            const way: P[] = [...stops[i].way];
            way.splice(best, 0, [Math.round(x), Math.round(y)]);
            const next = trips.patchStop(base, journey.id, stops[i].id, { way });
            this.held = { stop: stops[i].id, bend: best, base: next, moved: true };
            editor.live(next);
            return true;
        }
        return false;
    }

    private add({ x, y, shift }: Touch) {
        const { editor, journey } = this;
        const { by, roads } = editor.settings.journeys;
        const { at, place } = this.spot(x, y);
        const made = journey ?? trips.newJourney(editor.map, t("Journey {n}", { n: editor.map.journeys.length + 1 }));
        const stop = trips.newStop(at[0], at[1], place, by);
        const before = shift && editor.stop ? made.stops.findIndex((s) => s.id === editor.stop) : made.stops.length - 1;
        const stops = [...made.stops];
        stops.splice(before + 1, 0, stop);
        const join = (i: number) => {
            if (i > 0 && i < stops.length) stops[i] = { ...stops[i], way: roads ? this.road(editor.map, stops[i - 1], stops[i]) : [] };
        };
        join(before + 1);
        join(before + 2);
        editor.change((map) => (journey ? trips.patchJourney(map, made.id, { stops }) : { ...map, journeys: [...map.journeys, { ...made, stops }] }));
        editor.follow(made.id, stop.id);
    }
    private drop(journey: Journey, stop: Stop) {
        this.editor.change((map) => trips.removeStop(map, journey.id, stop.id));
        this.editor.follow(journey.id);
    }

    move({ x, y }: Touch) {
        const { editor, held, journey } = this;
        this.at = [x, y];
        if (!held || !journey) return;
        const stop = held.base.journeys.find((j) => j.id === journey.id)!.stops.find((s) => s.id === held.stop)!;
        if (!held.moved && held.bend === null && Math.hypot(stop.x - x, stop.y - y) < 6 * editor.pixel) return;
        held.moved = true;
        if (held.bend !== null) {
            const { bend } = held;
            return editor.live(trips.patchStop(held.base, journey.id, stop.id, { way: stop.way.map((p, i): P => (i === bend ? [Math.round(x), Math.round(y)] : p)) }));
        }
        const { at, place } = this.spot(x, y);
        editor.live(trips.patchStop(held.base, journey.id, stop.id, { x: at[0], y: at[1], place }));
    }
    up() {
        const { editor, held, journey } = this;
        this.held = null;
        if (!held) return;
        if (held.moved && held.bend === null && journey) {
            // The roads that were found by themselves are found again.
            const old = held.base.journeys.find((j) => j.id === journey.id)!.stops;
            const i = old.findIndex((s) => s.id === held.stop);
            const { stops } = journey;
            const again = [i, i + 1].filter((k) => k > 0 && k < old.length && JSON.stringify(old[k].way) === JSON.stringify(this.road(held.base, old[k - 1], old[k])));
            editor.live(trips.patchJourney(editor.map, journey.id, { stops: stops.map((s, k) => (again.includes(k) ? { ...s, way: this.road(editor.map, stops[k - 1], s) } : s)) }));
        }
        editor.drop();
    }
    hover(at: Touch | null) {
        const { editor, journey } = this;
        this.at = at && [at.x, at.y];
        editor.redrawOver();
        if (!at || !journey) return undefined;
        const reach = REACH * editor.pixel;
        if (journey.stops.some((s) => near([s.x, s.y], at.x, at.y, reach))) return editor.readOnly ? "pointer" : "move";
        return editor.readOnly ? "default" : undefined;
    }
    key(e: KeyboardEvent) {
        const { editor, journey } = this;
        const stop = journey?.stops.find((s) => s.id === editor.stop);
        if (!journey || !stop || editor.readOnly || (e.key !== "Delete" && e.key !== "Backspace")) return false;
        this.drop(journey, stop);
        return true;
    }
    cancel() {
        const { editor } = this;
        if (!editor.stop && !editor.journey) return false;
        editor.follow(editor.stop ? editor.journey : null);
        return true;
    }

    paint(c: CanvasRenderingContext2D, px: number) {
        const { editor, journey, at } = this;
        if (journey && !editor.readOnly) for (const { way } of journey.stops) for (const p of way) knob(c, p, px, { round: true, size: 3 });
        const stop = journey?.stops.find((s) => s.id === editor.stop);
        if (stop) ring(c, [stop.x, stop.y], 13 * px, px, "#ffffff");
        if (editor.readOnly || !at || this.held) return;
        const last = journey?.stops[journey.stops.length - 1];
        const to = this.spot(...(at as [number, number]));
        if (to.place) ring(c, to.at, 10 * px, px, "#ffffff");
        if (last) {
            path(c, [[last.x, last.y], to.at]);
            c.setLineDash([6 * px, 6 * px]);
            outline(c, px, journey!.color, 1.4);
            c.setLineDash([]);
        }
    }
}
