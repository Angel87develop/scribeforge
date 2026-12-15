/// What the user does to the family, written as relationships of the project:
/// the same ones that the sheets and the relationship map show. Each change is
/// one step of undo.

import type { Relationship } from "../../../shared/ipc";
import { getLanguage } from "../../../shared/i18n";
import { newRelationship, type Change } from "../../Relationship Map/lib/changes";
import { isStranger, type Kinfolk } from "./family";
import { wordFor } from "./kin";
import { childrenOf, parentsOf } from "./views";
import { familyTies, read, reversed, type Bond, type Gender, type Nature, type Tie } from "./words";

export type Relative = "parent" | "child" | "partner" | "sibling";
export type SiblingNature = "full" | "half" | "step";

/** What somebody is going to be to someone of the tree. */
export interface Wish {
    is: Relative;
    /** For the words; null for the ones for anybody. */
    gender: Gender | null;
    nature: Nature;
    bond: Bond;
    sibling: SiblingNature;
    /** The other parent of a child, or the one that half-siblings share. */
    also: string | null;
}

type Genders = ReadonlyMap<string, Gender>;

const word = (tie: Tie, gender: Gender | null | undefined) => wordFor(tie, gender ?? null, getLanguage()) ?? "";

/** A relationship that says what `from` is to `to`. */
function tied(from: string, to: string, tie: Tie, genders: Genders): Relationship {
    return {
        ...newRelationship(from, to),
        kind: tie.is === "union" ? "love" : "family",
        label: word(tie, genders.get(from)),
        back: word(reversed(tie), genders.get(to)),
    };
}

const parentTie = (nature: Nature): Tie => ({ is: "line", up: 1, nature });

/** Adds ties, in the place of the ones that said something else of the same two. */
const add = (made: Relationship[]): Change => (data) => {
    const pairs = new Map(made.map((r) => [[r.from, r.to].sort().join(), r.kind]));
    const replaced = new Set(
        familyTies(data.relationships)
            .filter((t) => (pairs.get([t.from, t.to].sort().join()) ?? "") === (t.tie.is === "union" ? "love" : "family"))
            .map((t) => t.id),
    );
    return { ...data, relationships: [...data.relationships.filter((r) => !replaced.has(r.id)), ...made] };
};

/** Makes `other` the parent, the child… of `me`. */
export function relate(folk: Kinfolk, me: string, other: string, wish: Wish): Change {
    const genders = new Map(folk.genders);
    if (wish.gender) genders.set(other, wish.gender);
    const change = add(
        wish.is === "parent"
            ? [tied(other, me, parentTie(wish.nature), genders)]
            : wish.is === "partner"
              ? [tied(me, other, { is: "union", bond: wish.bond }, genders)]
              : wish.is === "sibling"
                ? [tied(other, me, { is: "sibling", nature: wish.sibling }, genders), ...(wish.also && wish.sibling === "half" ? [tied(wish.also, other, parentTie("blood"), genders)] : [])]
                : [me, wish.also].flatMap((p) => (p ? [tied(p, other, parentTie(wish.nature), genders)] : [])),
    );
    // What was said of them for anybody can be said better now.
    return wish.gender && !folk.genders.has(other) ? (data) => setGender(other, wish.gender)(change(data)) : change;
}

/** Says what `from` is to `to`. */
export const settle = (folk: Kinfolk, from: string, to: string, tie: Tie): Change => add([tied(from, to, tie, folk.genders)]);

/** Says that a stranger of the tree is this character. */
export function nameStranger(folk: Kinfolk, stranger: string, character: string, gender: Gender | null): Change {
    const genders = new Map(folk.genders);
    if (gender) genders.set(character, gender);
    const known = (id: string) => !isStranger(id);
    const siblings = folk.families.filter((f) => f.children.includes(stranger)).flatMap((f) => f.children);
    return add([
        ...childrenOf(folk, stranger).filter(known).map((c) => tied(character, c, parentTie("blood"), genders)),
        ...parentsOf(folk, stranger).filter(known).map((p) => tied(p, character, parentTie("blood"), genders)),
        ...siblings.filter(known).map((s) => tied(character, s, { is: "sibling", nature: "full" }, genders)),
    ]);
}

/** Changes what a relationship says, such as a parent who was adoptive. */
export function setTie(folk: Kinfolk, id: string, tie: Tie): Change {
    return (data) => {
        const old = familyTies(data.relationships).find((t) => t.id === id);
        if (!old) return data;
        // Written from the child: the same tie, from the other side.
        const turned = old.tie.is === "line" && tie.is === "line" && Math.sign(old.tie.up) !== Math.sign(tie.up) ? reversed(tie) : tie;
        const next = tied(old.from, old.to, turned, folk.genders);
        return { ...data, relationships: data.relationships.map((r) => (r.id === id ? { ...r, label: next.label, back: next.back, mutual: true } : r)) };
    };
}

/** Writes all that is said of somebody for a woman, a man or anybody. */
export function setGender(id: string, gender: Gender | null): Change {
    return (data) => {
        const ties = new Map(familyTies(data.relationships).map((t) => [t.id, t.tie]));
        const relationships = data.relationships.map((r) => {
            const tie = ties.get(r.id);
            if (!tie || (r.from !== id && r.to !== id)) return r;
            const mine = r.from === id;
            const said = mine ? r.label : r.back;
            if (said && read(said)?.gender === gender) return r;
            const next = word(mine ? tie : reversed(tie), gender);
            return !next ? r : mine ? { ...r, label: next } : { ...r, back: next, mutual: true };
        });
        return relationships.some((r, i) => r !== data.relationships[i]) ? { ...data, relationships } : data;
    };
}
