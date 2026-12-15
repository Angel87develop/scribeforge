/// Lines with less points.

import type { P } from "./pen";

/** Fewer points for the same shape: none of those taken away was further than
 *  `reach` from the line that is left. */
export function simpler(points: readonly P[], reach: number): P[] {
    if (points.length < 3) return [...points];
    const keep = new Uint8Array(points.length);
    keep[0] = keep[points.length - 1] = 1;
    const spans: [number, number][] = [[0, points.length - 1]];
    while (spans.length) {
        const [a, b] = spans.pop()!;
        const [ax, ay] = points[a];
        const [bx, by] = points[b];
        const len = Math.hypot(bx - ax, by - ay);
        let far = 0;
        let at = -1;
        for (let i = a + 1; i < b; i++) {
            const [x, y] = points[i];
            const d = len < 1e-6 ? Math.hypot(x - ax, y - ay) : Math.abs((x - ax) * (by - ay) - (y - ay) * (bx - ax)) / len;
            if (d > far) (far = d), (at = i);
        }
        if (far > reach && at > 0) (keep[at] = 1), spans.push([a, at], [at, b]);
    }
    return points.filter((_, i) => keep[i]);
}
