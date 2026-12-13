/// Where the cards are: each one gets a place by itself, and all of them can
/// be arranged again. It also decides what is seen when the map opens.

import { useEffect, useRef, type MutableRefObject, type RefObject } from "react";
import type { RelationshipMapDto } from "../../../shared/ipc";
import { arrange, freePlace } from "../lib/arrange";
import * as edit from "../lib/changes";
import { allBoxes, around, CARD, middleOf, overlap, type Point } from "../lib/geometry";
import type { Card } from "../lib/subjects";
import type { Live, Scene } from "./useScene";
import type { Insets, MapView } from "./useView";

const ARRANGE_MS = 520;

interface Options {
    canvas: RefObject<HTMLDivElement | null>;
    control: MapView;
    /** The map was looked at before on this computer. */
    remembered: boolean;
    /** What the panels cover. */
    covered: MutableRefObject<Insets>;
    size: { w: number; h: number };
    data: RelationshipMapDto | null;
    cards: Card[] | null;
    scene: Scene;
    /** The card to show first. */
    focus: string | null;
    onFocus: (id: string) => void;
    /** Change the map with and without undo. */
    change: (update: edit.Change) => void;
    settle: (update: edit.Change) => void;
    setLive: (live: Live) => void;
}

const pairsOf = (data: RelationshipMapDto) => data.relationships.map((r): [string, string] => [r.from, r.to]);

export function useArranging(options: Options) {
    const { canvas, control, remembered, covered, size, data, cards, scene, focus, onFocus, change, settle, setLive } = options;
    /** The map has been shown once since it was opened. */
    const looked = useRef(false);

    // Every card has a place: all of them the first time, and later the new
    // ones where there is room.
    useEffect(() => {
        if (!data || !cards) return;
        const missing = cards.filter((c) => !data.map.characters[c.id]).map((c) => c.id);
        if (missing.length === 0) return;
        if (missing.length === cards.length && !looked.current) {
            settle(edit.put(arrange(missing, pairsOf(data))));
            return;
        }
        const c = control.center(covered.current);
        const r = canvas.current?.getBoundingClientRect();
        const middle = control.toMap(c.x + (r?.left ?? 0), c.y + (r?.top ?? 0));
        const taken = allBoxes(data);
        const found = missing.map((id): [string, Point] => {
            const near = data.relationships.flatMap((x) => {
                const other = data.map.characters[x.from === id ? x.to : x.to === id ? x.from : ""];
                return other ? [middleOf({ ...other, ...CARD })] : [];
            });
            const at = freePlace(taken, near[0] ?? middle);
            taken.push({ ...at, ...CARD });
            return [id, at];
        });
        settle(edit.put(found));
    }, [data, cards, canvas, control, covered, settle]);

    // The first look: the card asked for, what was on screen the last
    // time, or everything.
    useEffect(() => {
        if (looked.current || !data || !cards || !size.w) return;
        if (cards.some((c) => !data.map.characters[c.id])) return;
        looked.current = true;
        const place = focus && data.map.characters[focus];
        if (place) {
            if (place.hidden) settle(edit.hide([focus], false));
            onFocus(focus);
            return;
        }
        const { x, y, zoom } = control.now.current;
        const screen = { x: -x / zoom, y: -y / zoom, w: size.w / zoom, h: size.h / zoom };
        const boxes = allBoxes(data);
        if (remembered && boxes.some((b) => overlap(b, screen) > 0)) return;
        control.fit(around(boxes), covered.current, { smooth: false });
    }, [data, cards, size, focus, remembered, control, covered, settle, onFocus]);

    /** Give everybody a place again, moving them there. */
    return function reorder() {
        if (!data) return;
        const ids = scene.cast.map((c) => c.id);
        const made = arrange(ids, pairsOf(data));
        // What is pinned around stays; the cards go beside it.
        const board = around(scene.items.map((i) => scene.boxes.get(i.id)!));
        const cast = around([...made.values()].map((p) => ({ ...p, ...CARD })));
        const shift = board && cast && overlap(board, cast) ? board.x - cast.x - cast.w - 80 : 0;
        const goal = new Map([...made].map(([id, p]) => [id, { x: p.x + shift, y: p.y }]));

        const start = new Map(ids.map((id) => [id, scene.boxes.get(id)!]));
        const began = performance.now();
        const frame = (now: number) => {
            const k = Math.min(1, Math.max(0, (now - began) / ARRANGE_MS));
            if (k === 1) {
                setLive({});
                change(edit.rearrange(goal));
                return;
            }
            const e = 1 - (1 - k) ** 3;
            const places = ids.map((id): [string, Point] => {
                const a = start.get(id)!;
                const b = goal.get(id)!;
                return [id, { x: a.x + (b.x - a.x) * e, y: a.y + (b.y - a.y) * e }];
            });
            setLive({ places: new Map(places) });
            requestAnimationFrame(frame);
        };
        requestAnimationFrame(frame);
        const all = [...[...goal.values()].map((p) => ({ ...p, ...CARD })), ...(board ? [board] : [])];
        control.fit(around(all), covered.current);
    };
}
