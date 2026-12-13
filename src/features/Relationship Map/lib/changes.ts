/// Every change the user can make to the map, as functions from the old data
/// to the new one. Undo keeps the old one.

import type {
    ItemContent,
    MapArrow,
    MapItem,
    Position,
    Relationship,
    RelationshipMap,
    RelationshipMapDto as Data,
} from "../../../shared/ipc";
import type { Box, Point } from "./geometry";

export type Change = (data: Data) => Data;

const onMap = (update: (map: RelationshipMap) => Partial<RelationshipMap>): Change => (data) => ({
    ...data,
    map: { ...data.map, ...update(data.map) },
});

const onItems = (ids: ReadonlySet<string>, update: (item: MapItem) => MapItem): Change =>
    onMap((map) => ({ items: map.items.map((i) => (ids.has(i.id) ? update(i) : i)) }));

export const only = (id: string): ReadonlySet<string> => new Set([id]);

// ---- Where things are ------------------------------------------------------

export const moveBy = (ids: ReadonlySet<string>, dx: number, dy: number): Change =>
    onMap((map) => {
        const characters = { ...map.characters };
        for (const id of ids) {
            const p = characters[id];
            if (p) characters[id] = { ...p, x: p.x + dx, y: p.y + dy };
        }
        return {
            characters,
            items: map.items.map((i) => (ids.has(i.id) ? { ...i, x: i.x + dx, y: i.y + dy } : i)),
        };
    });

/** Put cards somewhere; the ones hidden show again. */
export const put = (places: Iterable<[string, Point]>): Change =>
    onMap((map) => {
        const characters: Record<string, Position> = { ...map.characters };
        for (const [id, p] of places) characters[id] = { x: p.x, y: p.y };
        return { characters };
    });

/** The same, but leaving hidden the ones that are. */
export const rearrange = (places: Iterable<[string, Point]>): Change =>
    onMap((map) => {
        const characters: Record<string, Position> = { ...map.characters };
        for (const [id, p] of places) characters[id] = { ...characters[id], x: p.x, y: p.y };
        return { characters, bends: {} };
    });

export const hide = (ids: Iterable<string>, hidden: boolean): Change =>
    onMap((map) => {
        const characters = { ...map.characters };
        for (const id of ids) {
            const { x, y } = characters[id] ?? { x: 0, y: 0 };
            characters[id] = hidden ? { x, y, hidden } : { x, y };
        }
        return { characters };
    });

export const resize = (id: string, b: Box): Change =>
    onItems(only(id), (i) => ({ ...i, x: b.x, y: b.y, width: b.w, height: b.h }));

/** Null goes back to the place the line has by itself. */
export const bend = (id: string, value: number | null): Change =>
    onMap((map) => {
        const bends = { ...map.bends };
        if (value === null) delete bends[id];
        else bends[id] = value;
        return { bends };
    });

/** Put items over or under the rest. */
export const reorder = (ids: ReadonlySet<string>, where: "front" | "back"): Change =>
    onMap((map) => {
        const these = map.items.filter((i) => ids.has(i.id));
        const others = map.items.filter((i) => !ids.has(i.id));
        return { items: where === "front" ? [...others, ...these] : [...these, ...others] };
    });

export const setBackground = (background: string): Change => onMap(() => ({ background }));

// ---- Relationships and arrows ----------------------------------------------

export function newRelationship(from: string, to: string): Relationship {
    return { id: crypto.randomUUID(), from, to, label: "", back: "", mutual: true, kind: "", color: "", line: "", note: "" };
}

export const addRelationship = (r: Relationship): Change => (data) => ({
    ...data,
    relationships: [...data.relationships, r],
});

export const patchRelationship = (id: string, patch: Partial<Relationship>): Change => (data) => ({
    ...data,
    relationships: data.relationships.map((r) => (r.id === id ? { ...r, ...patch } : r)),
});

/** Give each one the part of the other: the parent is now the child, and who
 *  betrayed was betrayed. */
export const flipRelationship = (id: string): Change => (data) => ({
    ...data,
    relationships: data.relationships.map((r) => (r.id === id ? { ...r, from: r.to, to: r.from } : r)),
});

export function newArrow(from: string, to: string): MapArrow {
    return { id: crypto.randomUUID(), from, to, label: "", color: "", line: "", mutual: false };
}

export const addArrow = (a: MapArrow): Change => onMap((map) => ({ arrows: [...map.arrows, a] }));

export const patchArrow = (id: string, patch: Partial<MapArrow>): Change =>
    onMap((map) => ({ arrows: map.arrows.map((a) => (a.id === id ? { ...a, ...patch } : a)) }));

// ---- Notes, pictures… ------------------------------------------------------

export const addItems = (items: MapItem[]): Change => onMap((map) => ({ items: [...map.items, ...items] }));

/** Change the content or the size of one item. */
export const patchItem = (id: string, patch: Partial<MapItem>): Change =>
    onItems(only(id), (i) => ({ ...i, ...patch }) as MapItem);

/** Give a colour to every item and arrow that can have one. */
export const paint = (ids: ReadonlySet<string>, color: string): Change =>
    onMap((map) => ({
        items: map.items.map((i) => (ids.has(i.id) && "color" in i ? { ...i, color } : i)),
        arrows: map.arrows.map((a) => (ids.has(a.id) ? { ...a, color } : a)),
    }));

/** Copies of some items, and of the arrows between them. */
export function copies(map: RelationshipMap, ids: ReadonlySet<string>, by: Point): { items: MapItem[]; arrows: MapArrow[] } {
    const renamed = new Map<string, string>();
    const items = map.items
        .filter((i) => ids.has(i.id))
        .map((i) => {
            const id = crypto.randomUUID();
            renamed.set(i.id, id);
            return { ...structuredClone(i), id, x: i.x + by.x, y: i.y + by.y };
        });
    const arrows = map.arrows
        .filter((a) => renamed.has(a.from) && renamed.has(a.to))
        .map((a) => ({ ...a, id: crypto.randomUUID(), from: renamed.get(a.from)!, to: renamed.get(a.to)! }));
    return { items, arrows };
}

export const addCopies = (made: { items: MapItem[]; arrows: MapArrow[] }): Change =>
    onMap((map) => ({ items: [...map.items, ...made.items], arrows: [...map.arrows, ...made.arrows] }));

/** Delete items, arrows and relationships. Cards are only hidden: characters
 *  and places belong to the story, not to the map. */
export const remove = (ids: ReadonlySet<string>): Change => (data) => {
    const { map, relationships } = data;
    const cast = Object.keys(map.characters).filter((id) => ids.has(id));
    const items = new Set(map.items.filter((i) => ids.has(i.id)).map((i) => i.id));
    const next: Data = {
        map: {
            ...map,
            items: map.items.filter((i) => !items.has(i.id)),
            arrows: map.arrows.filter((a) => !ids.has(a.id) && !items.has(a.from) && !items.has(a.to)),
        },
        relationships: relationships.filter((r) => !ids.has(r.id)),
    };
    return cast.length ? hide(cast, true)(next) : next;
};

/** A new item of a kind, with its usual size, around a point. */
export function newItem(content: ItemContent, at: Point, size: { w: number; h: number }): MapItem {
    return {
        ...content,
        id: crypto.randomUUID(),
        x: Math.round(at.x - size.w / 2),
        y: Math.round(at.y - size.h / 2),
        width: size.w,
        height: size.h,
    } as MapItem;
}
