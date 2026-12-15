/// Puts the people of each row in order and gives them their place from left to
/// right, with few lines crossed and the parents over the middle of their
/// children.

import type { Family, Kinfolk, Union } from "./family";
import type { Block } from "./generations";

export const CARD = { w: 108, h: 146 };
export const COUPLE_GAP = 30;
const SIBLING_GAP = 26;
const FAMILY_GAP = 54;
/** A line that goes through a row to one further down. */
const PASS = 22;

/** How many people are tried as the one from whom the rest is arranged. */
const STARTS = 6;

/** What takes a place in a row: a person with those they are with, or a line
 *  that goes through. */
export interface Node {
    row: number;
    members: string[];
    w: number;
    /** Left edge. */
    x: number;
    up: Edge[];
    down: Edge[];
}

/** From some parents to a child, or to the next row on the way to it. */
export interface Edge {
    family: Family;
    from: Node;
    to: Node;
    /** From the left edge of each node, for the order its people have now. */
    out: number;
    into: number;
    /** Who is at each end; null where the line only goes through. */
    parents: string[];
    child: string | null;
}

const width = (n: number) => n * CARD.w + (n - 1) * COUPLE_GAP;
const leftOf = (i: number) => i * (CARD.w + COUPLE_GAP);

/** Where the line to the children leaves, from the left edge. */
function outOf(node: Node, parents: string[]): number {
    if (!node.members.length) return node.w / 2;
    const at = parents.map((p) => node.members.indexOf(p)).filter((i) => i >= 0).sort((a, b) => a - b);
    if (at.length < 2) return leftOf(at[0] ?? 0) + CARD.w / 2;
    // Between the two; beside the furthest one when there are others.
    return leftOf(at[1]) - COUPLE_GAP / 2;
}
const intoOf = (node: Node, child: string | null) => (child ? leftOf(node.members.indexOf(child)) + CARD.w / 2 : node.w / 2);

/** Couples in a line: whoever had several goes between the first two. */
function chain(people: string[], unions: readonly Union[]): string[] {
    if (people.length < 3) return people;
    const next = new Map<string, string[]>(people.map((id) => [id, []]));
    for (const { a, b } of unions) if (next.has(a) && next.has(b)) next.get(a)!.push(b), next.get(b)!.push(a);
    const longestFrom = (start: string): string[] => {
        const way = new Map<string, string | null>([[start, null]]);
        let last = start;
        for (const id of way.keys()) {
            last = id;
            for (const other of next.get(id)!) if (!way.has(other)) way.set(other, id);
        }
        const out: string[] = [];
        for (let at: string | null = last; at; at = way.get(at) ?? null) out.push(at);
        return out;
    };
    const line = longestFrom(longestFrom(people[0])[0]);
    for (const id of people) {
        if (line.includes(id)) continue;
        const beside = Math.max(0, ...next.get(id)!.map((x) => line.indexOf(x)));
        line.splice(Math.min(line.length, beside + 2), 0, id);
    }
    return line;
}

/** The rows that come out of going from somebody outwards: the family of who is
 *  on the left of a couple goes to the left, and the other to the right. */
function outwards(start: Node, nodes: Node[], turn: (node: Node) => void): Node[][] {
    const rows: Node[][] = [];
    const seen = new Set<Node>();
    /** Whether it brings the family of somebody else with it. */
    const opens = (node: Node, by: Node, depth = 0): boolean => node.up.some((e) => e.from !== by) || (depth < 6 && node.down.some((e) => opens(e.to, node, depth + 1)));
    const children = (node: Node, side: number) => {
        const list = [...new Set(node.down.map((e) => e.to))].filter((x) => !seen.has(x));
        const at = (x: Node) => Math.min(...node.down.filter((e) => e.to === x).map((e) => e.out * side));
        return list.map((to) => ({ to, opens: opens(to, node), at: at(to) })).sort((a, b) => a.at - b.at || +a.opens - +b.opens);
    };
    const visit = (node: Node, side: number, by: string | null) => {
        if (seen.has(node)) return;
        seen.add(node);
        const row = (rows[node.row] ??= []);
        if (side > 0) row.push(node);
        else row.unshift(node);
        // Whoever leads here stays on the inner side.
        const last = node.members.length - 1;
        if (by && last > 0 && (side > 0 ? node.members.indexOf(by) > last / 2 : node.members.indexOf(by) < last / 2)) turn(node);
        for (const { to } of children(node, side)) visit(to, side, to.up.find((e) => e.from === node)!.child);
        for (const e of [...node.up].sort((a, b) => (a.into - b.into) * side)) visit(e.from, side, null);
    };

    seen.add(start);
    rows[start.row] = [start];
    const own = children(start, 1);
    const open = own.filter((c) => c.opens);
    const ways = [...own.filter((c) => !c.opens).map((c) => ({ ...c, side: 1 })), ...open.map((c, i) => ({ ...c, side: c.at > start.w / 2 ? 1 : i % 2 ? 1 : -1 }))];
    for (const { to, side } of ways) visit(to, side, to.up.find((e) => e.from === start)!.child);
    for (const e of start.up) visit(e.from, e.into < start.w / 2 ? -1 : 1, null);
    for (const node of nodes) visit(node, 1, null);
    return rows;
}

export interface Arranged {
    rows: Node[][];
    edges: Edge[];
    nodeOf: ReadonlyMap<string, Node>;
}

export function arrange({ people, rows: rowOf }: Block, folk: Kinfolk): Arranged {
    const there = new Set(people);
    const families = folk.families.filter((f) => there.has(f.children[0]));
    const unions = folk.unions.filter((u) => there.has(u.a) && rowOf.get(u.a) === rowOf.get(u.b));
    const nodeOf = new Map<string, Node>();
    const nodes: Node[] = [];
    const add = (row: number, members: string[]): Node => {
        const node: Node = { row, members, w: members.length ? width(members.length) : PASS, x: 0, up: [], down: [] };
        nodes.push(node);
        for (const id of members) nodeOf.set(id, node);
        return node;
    };

    // ---- People with those they are with ----

    const left = new Set(people);
    for (const id of people) {
        if (!left.has(id)) continue;
        const group = [id];
        left.delete(id);
        for (const at of group)
            for (const { a, b } of unions) {
                const other = a === at ? b : b === at ? a : null;
                if (other && left.delete(other)) group.push(other);
            }
        add(rowOf.get(id)!, chain(group, unions));
    }

    // ---- Lines from parents to children ----

    const edges: Edge[] = [];
    const join = (family: Family, from: Node, to: Node, parents: string[], child: string | null) => {
        const edge: Edge = { family, from, to, parents, child, out: 0, into: 0 };
        edges.push(edge);
        from.down.push(edge);
        to.up.push(edge);
    };
    for (const family of families) {
        const first = Math.min(...family.children.map((c) => rowOf.get(c)!));
        // Couples of two rows: the line leaves from the lowest of them.
        const parents = [...family.parents].sort((a, b) => rowOf.get(b)! - rowOf.get(a)!);
        const from = parents.length ? nodeOf.get(parents[0])! : add(first - 1, []);
        const mine = parents.filter((p) => nodeOf.get(p) === from);
        let passing: Node[] = [from];
        const last = Math.max(...family.children.map((c) => rowOf.get(c)!));
        for (let row = from.row + 1; row <= last; row++) {
            const before = passing[0];
            for (const child of family.children) if (rowOf.get(child) === row) join(family, before, nodeOf.get(child)!, before === from ? mine : [], child);
            if (family.children.some((c) => rowOf.get(c)! > row)) {
                const pass = add(row, []);
                join(family, before, pass, before === from ? mine : [], null);
                passing = [pass];
            }
        }
    }
    const measure = (node: Node) => {
        for (const e of node.down) e.out = outOf(node, e.parents);
        for (const e of node.up) e.into = intoOf(node, e.child);
    };
    nodes.forEach(measure);

    const top = Math.min(...nodes.map((n) => n.row));
    for (const node of nodes) node.row -= top;
    const rows: Node[][] = Array.from({ length: Math.max(...nodes.map((n) => n.row)) + 1 }, () => []);
    const turn = (node: Node) => {
        node.members.reverse();
        measure(node);
    };

    const family = (node: Node) => node.up.map((e) => e.family);
    const gap = (a: Node, b: Node) => (!a.members.length || !b.members.length ? SIBLING_GAP : family(a).some((f) => family(b).includes(f)) ? SIBLING_GAP : FAMILY_GAP);

    /** As near as can be to where each one wants to be, without touching. */
    const place = (row: Node[], wish: (node: Node) => number, weight: (node: Node) => number = () => 1) => {
        let sum = 0;
        const starts = row.map((node, i) => (i ? (sum += row[i - 1].w + gap(row[i - 1], node)) : 0));
        const pools: { at: number; weight: number; count: number }[] = [];
        row.forEach((node, i) => {
            let pool = { at: wish(node) - starts[i], weight: weight(node), count: 1 };
            while (pools.length && pools[pools.length - 1].at >= pool.at) {
                const before = pools.pop()!;
                const total = before.weight + pool.weight;
                pool = { at: (before.at * before.weight + pool.at * pool.weight) / total, weight: total, count: before.count + pool.count };
            }
            pools.push(pool);
        });
        let i = 0;
        for (const pool of pools) for (let k = 0; k < pool.count; k++, i++) row[i].x = pool.at + starts[i];
    };

    const mean = (of: number[]) => (of.length ? of.reduce((a, b) => a + b, 0) / of.length : null);
    /** Right under the parents. */
    const under = (node: Node) => mean(node.up.map((e) => e.from.x + e.out - e.into));
    /** Over the middle of the children. */
    const middle = (from: Node, of: Family) => {
        const at = from.down.filter((e) => e.family === of).map((e) => e.to.x + e.into);
        return (Math.min(...at) + Math.max(...at)) / 2;
    };
    const over = (node: Node) => {
        const of = [...new Set(node.down.map((e) => e.family))];
        return mean(of.map((f) => middle(node, f) - node.down.find((e) => e.family === f)!.out));
    };
    /** With the lines of both sides as short as they can be. */
    const between = (node: Node) => mean([...node.up.map((e) => e.from.x + e.out - e.into), ...node.down.map((e) => e.to.x + e.into - e.out)]);

    // Who is joined to nobody here goes near the one they have a loose tie with.
    const beside = new Map<Node, Node>();
    for (const l of folk.loose) {
        const [a, b] = [nodeOf.get(l.from), nodeOf.get(l.to)];
        if (!a || !b || a === b) continue;
        for (const [one, other] of [[a, b], [b, a]]) if (!one.up.length && !one.down.length && !beside.has(one)) beside.set(one, other);
    }
    const near = (node: Node) => {
        const other = beside.get(node);
        return other ? other.x + (other.w - node.w) / 2 : node.x;
    };

    const crossings = (row: Node[]) => {
        const lines = row.flatMap((n) => n.down).map((e) => [e.from.x + e.out, e.to.x + e.into]);
        let count = 0;
        for (let i = 0; i < lines.length; i++)
            for (let j = i + 1; j < lines.length; j++) if ((lines[i][0] - lines[j][0]) * (lines[i][1] - lines[j][1]) < -1) count++;
        return count;
    };
    const cost = () => rows.reduce((sum, row) => sum + crossings(row), 0) * 900 + edges.reduce((sum, e) => sum + Math.abs(e.from.x + e.out - e.to.x - e.into), 0) + [...beside.keys()].reduce((sum, n) => sum + Math.abs(near(n) - n.x), 0) / 2;

    const pull = (node: Node) => [...node.up.map((e) => Math.abs(e.from.x + e.out - node.x - e.into)), ...node.down.map((e) => Math.abs(e.to.x + e.into - node.x - e.out))].reduce((a, b) => a + b, 0);

    const keep = () => rows.map((row) => row.map((node) => ({ node, x: node.x, members: [...node.members] })));
    const restore = (kept: ReturnType<typeof keep>) =>
        kept.forEach((row, i) => {
            rows[i] = row.map(({ node, x, members }) => {
                Object.assign(node, { x, members: [...members] });
                measure(node);
                return node;
            });
        });

    const settle = (turns: number) => {
        for (let k = 0; k < turns; k++) {
            for (const row of [...rows, ...[...rows].reverse()]) place(row, (n) => between(n) ?? near(n), (n) => n.up.length + n.down.length || 0.2);
        }
    };

    // ---- A first order, from several of them ----

    let best = keep();
    let least = Infinity;
    const ties = (n: Node) => n.up.length + n.down.length + n.members.length;
    for (const start of [...nodes].sort((a, b) => ties(b) - ties(a)).slice(0, STARTS)) {
        outwards(start, nodes, turn).forEach((list, i) => (rows[i] = list));
        for (const row of rows) place(row, () => 0);
        settle(4);
        const now = cost();
        if (now < least - 1) (least = now), (best = keep());
    }
    restore(best);

    // ---- Each one where the others pull ----

    for (let k = 0; k < 26 && least > 0; k++) {
        for (const row of k % 2 ? [...rows].reverse() : rows) {
            const wish = new Map(row.map((n) => [n, (k % 2 ? over(n) : under(n)) ?? near(n)]));
            row.sort((a, b) => wish.get(a)! + a.w / 2 - wish.get(b)! - b.w / 2);
            place(row, (n) => wish.get(n)!);
            for (const node of row) {
                if (node.members.length < 2) continue;
                const before = pull(node);
                turn(node);
                if (pull(node) >= before - 1) turn(node);
            }
        }
        settle(2);
        const now = cost();
        if (now < least - 1) (least = now), (best = keep());
    }
    restore(best);

    // ---- Neighbours that are better the other way round ----

    if (people.length < 240)
        for (let k = 0, better = true; better && k < 8; k++) {
            better = false;
            for (let r = 0; r < rows.length; r++)
                for (let i = 0; i < rows[r].length; i++) {
                    const couple = rows[r][i];
                    if (couple.members.length < 2) continue;
                    const kept = keep();
                    turn(couple);
                    settle(1);
                    const now = cost();
                    if (now < least - 1) (least = now), (better = true);
                    else restore(kept);
                }
            for (let r = 0; r < rows.length; r++)
                for (let i = 1; i < rows[r].length; i++) {
                    const kept = keep();
                    const row = rows[r];
                    [row[i - 1], row[i]] = [row[i], row[i - 1]];
                    settle(1);
                    const now = cost();
                    if (now < least - 1) (least = now), (better = true);
                    else restore(kept);
                }
        }
    settle(120);
    // The last word is for the parents: right over their children.
    for (const row of [...rows].reverse()) place(row, (n) => over(n) ?? n.x, (n) => (n.down.length ? 1 : 0.05));
    for (const row of rows) place(row, (n) => (n.down.length ? n.x : (under(n) ?? n.x)), (n) => (n.down.length ? 50 : 1));
    return { rows, edges, nodeOf };
}
