/// What the panel on the right tells about.

import type { MapArrow, Relationship, RelationshipMapDto } from "../../../shared/ipc";
import type { Card } from "./subjects";

export type Details =
    | { kind: "card"; card: Card }
    | { kind: "relationship"; relationship: Relationship; from: Card; to: Card }
    | { kind: "arrow"; arrow: MapArrow };

/** Null for a note, a picture… which have their bar, and for nothing. */
export function findDetails(data: RelationshipMapDto | null, cards: Card[] | null, id: string | null): Details | null {
    if (!data || !cards || !id) return null;
    const find = (wanted: string) => cards.find((c) => c.id === wanted);
    const card = find(id);
    if (card) return { kind: "card", card };
    const relationship = data.relationships.find((r) => r.id === id);
    if (relationship) {
        const from = find(relationship.from);
        const to = find(relationship.to);
        return from && to ? { kind: "relationship", relationship, from, to } : null;
    }
    const arrow = data.map.arrows.find((a) => a.id === id);
    return arrow ? { kind: "arrow", arrow } : null;
}
