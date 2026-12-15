/// What part of the family is shown: all of it, or only what matters to one
/// person.

import type { Kinfolk } from "./family";

export type Show = "everyone" | "ancestors" | "descendants" | "close";

export interface View {
    show: Show;
    /** The person it is about; null when everyone is shown. */
    who: string | null;
}

export const EVERYONE: View = { show: "everyone", who: null };

export const parentsOf = (folk: Kinfolk, id: string) => (folk.parents.get(id) ?? []).map((p) => p.parent);

export function childrenOf(folk: Kinfolk, id: string): string[] {
    const out = new Set<string>();
    for (const f of folk.families) if (f.parents.includes(id)) for (const c of f.children) out.add(c);
    return [...out];
}

export const partnersOf = (folk: Kinfolk, id: string) => folk.unions.flatMap((u) => (u.a === id ? [u.b] : u.b === id ? [u.a] : []));

export function siblingsOf(folk: Kinfolk, id: string): string[] {
    const out = new Set<string>();
    for (const f of folk.families) if (f.children.includes(id)) for (const c of f.children) out.add(c);
    for (const p of folk.parents.get(id) ?? []) if (p.nature !== "step") for (const c of childrenOf(folk, p.parent)) out.add(c);
    out.delete(id);
    return [...out];
}

/** Everybody found by taking the same step again and again. */
function all(from: string, step: (id: string) => string[], most = Infinity): Set<string> {
    const out = new Map<string, number>([[from, 0]]);
    for (const [id, far] of out) if (far < most) for (const next of step(id)) if (!out.has(next)) out.set(next, far + 1);
    return new Set(out.keys());
}

export const ancestorsOf = (folk: Kinfolk, id: string) => all(id, (x) => parentsOf(folk, x));

function peopleOf(folk: Kinfolk, { show, who }: View): Set<string> | null {
    if (show === "everyone" || !who || !folk.people.includes(who)) return null;
    if (show === "ancestors") return ancestorsOf(folk, who);
    const down = all(who, (x) => childrenOf(folk, x), show === "close" ? 2 : Infinity);
    const out = new Set(down);
    for (const id of down) for (const p of partnersOf(folk, id)) out.add(p);
    if (show === "close") {
        for (const id of all(who, (x) => parentsOf(folk, x), 2)) out.add(id);
        for (const id of siblingsOf(folk, who)) out.add(id);
    }
    return out;
}

/** The family with only those that a view shows. */
export function seenIn(folk: Kinfolk, view: View): Kinfolk {
    const keep = peopleOf(folk, view);
    if (!keep) return folk;
    const has = (id: string) => keep.has(id);
    return {
        ...folk,
        people: folk.people.filter(has),
        parents: new Map([...folk.parents].filter(([id]) => has(id)).map(([id, list]) => [id, list.filter((p) => has(p.parent))])),
        unions: folk.unions.filter((u) => has(u.a) && has(u.b)),
        families: folk.families
            .map((f) => ({ ...f, parents: f.parents.filter(has), children: f.children.filter(has) }))
            .filter((f) => f.children.length > 0 && f.parents.length + f.children.length > 1),
        loose: folk.loose.filter((l) => has(l.from) && has(l.to)),
    };
}
