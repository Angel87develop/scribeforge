/// What a relationship, or a connection between places, is called and how it
/// is drawn, from its kind and the words the user gave it.
///
/// Only the ids and the colours of the kinds are fixed. A suggestion is
/// written into the relationship in the language of the interface, and is the
/// user's text from then on.

import type { Relationship } from "../../../shared/ipc";
import { t } from "../../../shared/i18n";
import { CONNECTIONS } from "./connectionKinds";
import { OTHER, type Kind, type Suggestion } from "./kind";
import { RELATIONSHIPS } from "./relationshipKinds";
import { OWN_KINDS } from "./thingKinds";

const ALL = [...RELATIONSHIPS, ...CONNECTIONS, ...OWN_KINDS];

export const findKind = (id: string): Kind => ALL.find((k) => k.id === id) ?? OTHER;

/** These kinds and the ones of the relationships that are not among them: a
 *  map of everything has lines that come from the others. */
export function withUsed(kinds: Kind[], relationships: Pick<Relationship, "kind">[]): Kind[] {
    const others = new Set(relationships.map((r) => findKind(r.kind)).filter((k) => !kinds.includes(k)));
    return others.size ? [...kinds, ...others] : kinds;
}

export const colorOf = (r: Relationship): string => r.color || findKind(r.kind).color;

/** "Mother ⇄ Daughter", "Friend ⇄", "Betrayed"; empty while nothing has been
 *  said about it. */
export function describe(r: Pick<Relationship, "label" | "back" | "mutual" | "kind">): string {
    const label = r.label || (r.kind && r.kind !== OTHER.id ? t(findKind(r.kind).name) : "");
    if (!r.mutual || !(label || r.back)) return label;
    return [label, "⇄", r.back].filter(Boolean).join(" ");
}

/** What one of the two is to the other: "Daughter". */
export function wordOf(r: Relationship, id: string): string {
    const word = r.from !== id && r.mutual ? r.back || r.label : r.label;
    return word || (r.kind ? t(findKind(r.kind).name) : "");
}

export const suggestionText = (s: Suggestion): string =>
    describe({ label: t(s.label), back: s.back ? t(s.back) : "", mutual: !s.oneWay, kind: "" });
