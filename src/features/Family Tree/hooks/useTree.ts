/// From the relationships of the project to the tree on screen.

import { useMemo } from "react";
import { getLanguage } from "../../../shared/i18n";
import type { CharacterDto, Relationship } from "../../../shared/ipc";
import { draw } from "../lib/drawing";
import { gather } from "../lib/family";
import { Kin } from "../lib/kin";
import { seenIn, type View } from "../lib/views";
import { familyTies } from "../lib/words";

/** `alone`: somebody to show even without family. */
export function useTree(relationships: readonly Relationship[] | undefined, characters: CharacterDto[] | null, view: View, alone: string | null) {
    const people = useMemo(() => new Map((characters ?? []).map((c) => [c.id, c])), [characters]);
    const ties = useMemo(() => familyTies((relationships ?? []).filter((r) => people.has(r.from) && people.has(r.to))), [relationships, people]);
    const folk = useMemo(() => gather(ties, new Map([...people.values()].flatMap((c) => (c.age === null ? [] : [[c.id, c.age]])))), [ties, people]);
    const kin = useMemo(() => new Kin(folk, getLanguage()), [folk]);
    const guest = alone && people.has(alone) && !folk.people.includes(alone) ? alone : null;
    const drawing = useMemo(() => {
        const seen = seenIn(folk, view);
        return draw(guest ? { ...seen, people: [...seen.people, guest] } : seen);
    }, [folk, view, guest]);
    return { people, ties, folk, kin, drawing };
}
