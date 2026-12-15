/// Who is whose child and who is with whom: the family behind the ties that
/// the author wrote. What is not said but follows from it is worked out here,
/// such as the parents of a sister. Someone who has to exist but has no
/// character ("an uncle" needs a parent in between) is a stranger, with an id
/// that begins with "?".

import type { Bond, FamilyTie, Gender, Nature } from "./words";

export interface ParentLink {
    parent: string;
    nature: Nature;
    /** The relationship that says it; null when it was worked out. */
    tie: string | null;
}

export interface Union {
    id: string;
    a: string;
    b: string;
    /** Null when all that is known is that they have children. */
    bond: Bond | null;
    /** The relationship that says it. */
    tie: string | null;
}

/** Those who have the same parents. */
export interface Family {
    id: string;
    /** None, one or two. */
    parents: string[];
    children: string[];
    nature: Nature;
}

/** A tie that does not fit in the tree, because it is not known how. */
export interface Loose {
    id: string;
    from: string;
    to: string;
    label: string;
    /** Generations of `from` over `to`, if it is known. */
    up: number | null;
}

export type Trouble = { kind: "circle"; who: string[] } | { kind: "parents"; who: string[] } | { kind: "age"; who: string[] };

export interface Kinfolk {
    /** Characters and strangers of the tree. */
    people: string[];
    parents: ReadonlyMap<string, ParentLink[]>;
    unions: Union[];
    families: Family[];
    loose: Loose[];
    genders: ReadonlyMap<string, Gender>;
    /** What the author says that one is to another, by `from>to`. */
    said: ReadonlyMap<string, string>;
    troubles: Trouble[];
}

export const isStranger = (id: string) => id.startsWith("?");
const pair = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);

/** Groups that are joined two at a time. */
export class Groups {
    private readonly up = new Map<string, string>();
    of(id: string): string {
        let at = id;
        while (this.up.has(at)) at = this.up.get(at)!;
        return at;
    }
    join(a: string, b: string) {
        const [x, y] = [this.of(a), this.of(b)];
        if (x !== y) this.up.set(y, x);
    }
    together = (a: string, b: string) => this.of(a) === this.of(b);
}

export function gather(ties: readonly FamilyTie[], ages: ReadonlyMap<string, number> = new Map()): Kinfolk {
    const people = new Set<string>();
    const parents = new Map<string, ParentLink[]>();
    const unions = new Map<string, Union>();
    const loose: Loose[] = [];
    const genders = new Map<string, Gender>();
    const troubles: Trouble[] = [];
    const said = new Map<string, string>();
    let strangers = 0;

    const parentsOf = (id: string) => parents.get(id) ?? [];
    const above = (id: string, top: string, seen = new Set<string>()): boolean => {
        if (id === top) return true;
        if (seen.has(id)) return false;
        seen.add(id);
        return parentsOf(id).some((p) => above(p.parent, top, seen));
    };
    const addParent = (child: string, parent: string, nature: Nature, tie: string | null) => {
        const list = parentsOf(child);
        const old = list.find((p) => p.parent === parent);
        if (old) {
            if (old.tie === null && tie) Object.assign(old, { tie, nature });
            return;
        }
        if (above(parent, child)) {
            troubles.push({ kind: "circle", who: [child, parent] });
            return;
        }
        people.add(child).add(parent);
        parents.set(child, [...list, { parent, nature, tie }]);
    };
    const addUnion = (a: string, b: string, bond: Bond | null, tie: string | null) => {
        const key = pair(a, b);
        const old = unions.get(key);
        if (old && (old.bond !== null || bond === null)) return;
        people.add(a).add(b);
        unions.set(key, { id: key, a, b, bond, tie });
    };
    const stranger = () => {
        const id = `?${++strangers}`;
        people.add(id);
        return id;
    };
    const setAside = (t: FamilyTie, up: number | null) => {
        people.add(t.from).add(t.to);
        loose.push({ id: t.id, from: t.from, to: t.to, label: t.label || t.back, up });
    };

    for (const t of ties) {
        if (t.fromGender && !genders.has(t.from)) genders.set(t.from, t.fromGender);
        if (t.toGender && !genders.has(t.to)) genders.set(t.to, t.toGender);
        if (t.label) said.set(`${t.from}>${t.to}`, t.label);
        if (t.back) said.set(`${t.to}>${t.from}`, t.back);
    }

    // ---- What is said ----

    for (const t of ties) {
        if (t.tie.is === "line" && t.tie.up === 1) addParent(t.to, t.from, t.tie.nature, t.id);
        if (t.tie.is === "line" && t.tie.up === -1) addParent(t.from, t.to, t.tie.nature, t.id);
        if (t.tie.is === "union") addUnion(t.from, t.to, t.tie.bond, t.id);
    }

    // ---- Siblings have the same parents ----

    const litters = new Groups();
    const half: FamilyTie[] = [];
    for (const t of ties) {
        if (t.tie.is !== "sibling") continue;
        people.add(t.from).add(t.to);
        if (t.tie.nature === "full") litters.join(t.from, t.to);
        else half.push(t);
    }
    const litterOf = new Map<string, string[]>();
    for (const id of people) litterOf.set(litters.of(id), [...(litterOf.get(litters.of(id)) ?? []), id]);
    for (const litter of litterOf.values()) {
        if (litter.length < 2) continue;
        const known = litter.flatMap((id) => parentsOf(id).filter((p) => p.nature === "blood"));
        for (const id of litter) {
            for (const { parent } of known) {
                if (parentsOf(id).filter((p) => p.nature === "blood").length >= 2) break;
                if (!litter.includes(parent)) addParent(id, parent, "blood", null);
            }
        }
    }
    const related = (a: string, b: string) => a === b || litters.together(a, b) || parentsOf(a).some((p) => parentsOf(b).some((q) => q.parent === p.parent));
    const withAny = (a: string, b: string) => unions.has(pair(a, b));
    for (const t of half) if (!related(t.from, t.to) && !parentsOf(t.from).some((p) => parentsOf(t.to).some((q) => withAny(p.parent, q.parent)))) setAside(t, 0);

    // ---- Further away: somebody has to be in between ----

    /** Those at `steps` generations over someone. */
    const aboveBy = (id: string, steps: number): string[] => (steps === 0 ? [id] : parentsOf(id).flatMap((p) => aboveBy(p.parent, steps - 1)));
    const bloodParents = (id: string) => parentsOf(id).filter((p) => p.nature === "blood").map((p) => p.parent);

    for (const t of ties) {
        if (t.tie.is !== "line" || Math.abs(t.tie.up) < 2) continue;
        const steps = Math.abs(t.tie.up);
        const [old, young] = t.tie.up > 0 ? [t.from, t.to] : [t.to, t.from];
        people.add(old).add(young);
        if (aboveBy(young, steps).includes(old)) continue;
        // The one at the top of what is known, when there is no doubt of which.
        let at = young;
        let left = steps;
        while (left > 1 && bloodParents(at).length === 1) (at = bloodParents(at)[0]), left--;
        if (bloodParents(at).length > (left > 1 ? 0 : 1)) {
            setAside(t, t.tie.up);
            continue;
        }
        for (; left > 1; left--) {
            const between = stranger();
            addParent(at, between, "blood", null);
            at = between;
        }
        addParent(at, old, "blood", null);
    }

    for (const t of ties) {
        if (t.tie.is !== "side") continue;
        const { up } = t.tie;
        people.add(t.from).add(t.to);
        // Seen from the younger one; of two cousins, from the one whose
        // parents are not known.
        const turned = up < 0 || (up === 0 && bloodParents(t.to).length > 0 && !bloodParents(t.from).length);
        const [old, young] = turned ? [t.to, t.from] : [t.from, t.to];
        const steps = Math.abs(up);
        const line = aboveBy(young, Math.max(1, steps));
        const mine = up === 0 ? bloodParents(old) : [old];
        const spouses = [...unions.values()].flatMap((u) => (mine.includes(u.a) ? [u.b] : mine.includes(u.b) ? [u.a] : []));
        if (line.some((x) => [...mine, ...spouses].some((y) => x !== y && related(x, y)))) continue;
        if (steps < 2 && !bloodParents(young).length && mine.length < 2) {
            const between = stranger();
            addParent(young, between, "blood", null);
            const other = mine[0] ?? stranger();
            if (!mine.length) addParent(old, other, "blood", null);
            const theirs = parentsOf(other);
            if (theirs.length) for (const p of theirs) addParent(between, p.parent, p.nature, null);
            else litters.join(other, between);
            continue;
        }
        setAside(t, up);
    }

    for (const t of ties) if (t.tie.is === "kin") followed(t, unions, parentsOf, related) || setAside(t, t.tie.up);

    // ---- Families ----

    const families = new Map<string, Family>();
    const put = (id: string, list: string[], child: string, nature: Nature) => {
        const family = families.get(id) ?? { id, parents: list, children: [], nature };
        if (!family.children.includes(child)) family.children.push(child);
        families.set(id, family);
    };
    const ofTwo = (list: string[]): string[][] => {
        // Who is with whom, when there are more than two.
        if (list.length < 3) return list.length ? [list] : [];
        for (let i = 0; i < list.length; i++)
            for (let j = i + 1; j < list.length; j++)
                if (withAny(list[i], list[j])) return [[list[i], list[j]], ...list.filter((_, k) => k !== i && k !== j).map((x) => [x])];
        return [list.slice(0, 2), ...list.slice(2).map((x) => [x])];
    };
    for (const [child, links] of parents) {
        const blood = links.filter((p) => p.nature === "blood").map((p) => p.parent);
        if (blood.length > 2) troubles.push({ kind: "parents", who: [child, ...blood] });
        for (const nature of ["blood", "adopted", "foster", "step"] as const) {
            let list = links.filter((p) => p.nature === nature).map((p) => p.parent);
            // Somebody is a stepmother for being with the father: the line
            // that joins them says it.
            if (nature === "step") list = list.filter((x) => !links.some((p) => p.nature !== "step" && withAny(p.parent, x)));
            for (const two of nature === "blood" || list.length > 2 || list.every((x) => withAny(x, list[0]) || x === list[0]) ? ofTwo(list) : list.map((x) => [x])) {
                const sorted = [...two].sort();
                put(`${nature}:${sorted.join("|")}`, sorted, child, nature);
                if (sorted.length === 2) addUnion(sorted[0], sorted[1], null, null);
            }
        }
    }
    const orphans = new Map<string, string[]>();
    for (const id of people) if (!bloodParents(id).length) orphans.set(litters.of(id), [...(orphans.get(litters.of(id)) ?? []), id]);
    for (const [id, list] of orphans) if (list.length > 1) families.set(`none:${id}`, { id: `none:${id}`, parents: [], children: list, nature: "blood" });

    for (const family of families.values()) {
        family.children.sort((a, b) => (ages.get(b) ?? -1) - (ages.get(a) ?? -1));
        for (const child of family.children)
            for (const parent of family.parents)
                if (family.nature === "blood" && (ages.get(parent) ?? Infinity) <= (ages.get(child) ?? -1)) troubles.push({ kind: "age", who: [parent, child] });
    }

    return { people: [...people], parents, unions: [...unions.values()], families: [...families.values()], loose, genders, said, troubles };
}

/** Whether a tie by marriage can already be read in the tree. */
function followed(t: FamilyTie, unions: ReadonlyMap<string, Union>, parentsOf: (id: string) => ParentLink[], related: (a: string, b: string) => boolean): boolean {
    if (t.tie.is !== "kin" || t.tie.up === null) return false;
    const spouses = (id: string) => [...unions.values()].flatMap((u) => (u.a === id ? [u.b] : u.b === id ? [u.a] : []));
    const { from, to } = t;
    const isParent = (old: string, young: string) => parentsOf(young).some((p) => p.parent === old);
    if (t.tie.up === 1) return spouses(to).some((s) => isParent(from, s));
    if (t.tie.up === -1) return spouses(from).some((s) => isParent(to, s));
    return spouses(from).some((s) => related(s, to)) || spouses(to).some((s) => related(s, from));
}
