/// In which row each one goes: the parents over their children, and couples and
/// siblings side by side whenever the family allows it.

import { Groups, type Kinfolk } from "./family";

export interface Block {
    /** Those who are joined by anything. */
    people: string[];
    /** Row of each one; 0 is the first. */
    rows: ReadonlyMap<string, number>;
}

export function inRows({ people, families, unions, loose }: Kinfolk): Block[] {
    const level = new Groups();
    const over: [string, string][] = families.flatMap((f) => f.parents.flatMap((p) => f.children.map((c): [string, string] => [p, c])));

    /** Groups right under each one. */
    const under = () => {
        const out = new Map<string, Set<string>>();
        for (const [p, c] of over) out.set(level.of(p), (out.get(level.of(p)) ?? new Set()).add(level.of(c)));
        return out;
    };
    let below = under();
    const reaches = (from: string, to: string, seen = new Set<string>()): boolean => {
        if (from === to) return true;
        if (seen.has(from)) return false;
        seen.add(from);
        for (const next of below.get(from) ?? []) if (reaches(next, to, seen)) return true;
        return false;
    };
    const beside = (a: string, b: string) => {
        const [x, y] = [level.of(a), level.of(b)];
        // An uncle married to his niece stays where he is.
        if (x === y || reaches(x, y) || reaches(y, x)) return;
        level.join(a, b);
        below = under();
    };
    for (const u of unions) beside(u.a, u.b);
    for (const f of families) for (const c of f.children.slice(1)) beside(f.children[0], c);

    // ---- The longest way down to each one ----

    const groups = [...new Set(people.map((id) => level.of(id)))];
    const above = new Map<string, string[]>();
    for (const [p, list] of below) for (const c of list) above.set(c, [...(above.get(c) ?? []), p]);
    const row = new Map<string, number>();
    const depth = (g: string): number => {
        if (!row.has(g)) {
            row.set(g, 0);
            row.set(g, Math.max(0, ...(above.get(g) ?? []).map((p) => depth(p) + 1)));
        }
        return row.get(g)!;
    };
    groups.forEach(depth);
    // Those who come from outside go right over their children.
    for (const g of [...groups].sort((a, b) => row.get(b)! - row.get(a)!)) {
        const children = [...(below.get(g) ?? [])];
        if (children.length && !above.get(g)?.length) row.set(g, Math.min(...children.map((c) => row.get(c)!)) - 1);
    }

    // ---- Blocks, and the ties that join them ----

    const blocks = new Groups();
    for (const [p, c] of over) blocks.join(p, c);
    for (const u of unions) blocks.join(u.a, u.b);
    for (const f of families) for (const c of f.children) blocks.join(f.children[0], c);
    const rowOf = (id: string) => row.get(level.of(id))!;
    for (const t of loose) {
        if (blocks.together(t.from, t.to)) continue;
        const move = rowOf(t.from) + (t.up ?? 0) - rowOf(t.to);
        const moving = new Set(people.filter((id) => blocks.together(id, t.to)).map((id) => level.of(id)));
        for (const g of moving) row.set(g, row.get(g)! + move);
        blocks.join(t.from, t.to);
    }

    const out = new Map<string, string[]>();
    for (const id of people) out.set(blocks.of(id), [...(out.get(blocks.of(id)) ?? []), id]);
    return [...out.values()].map((list) => {
        const top = Math.min(...list.map(rowOf));
        return { people: list, rows: new Map(list.map((id) => [id, rowOf(id) - top])) };
    });
}
