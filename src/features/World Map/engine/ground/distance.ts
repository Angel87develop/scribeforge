/// How far each cell is from the nearest coast: what the edge of the water,
/// the shadows and the ripples are drawn with. Exact distance transform
/// (Felzenszwalb and Huttenlocher), in two passes of one dimension.

const FAR = 1e12;

/** Room for the passes, kept between calls: a brush asks for it all the time. */
let room = { outer: new Float64Array(0), inner: new Float64Array(0), f: new Float64Array(0), z: new Float64Array(0), v: new Uint32Array(0) };

/** Writes in `out` the distance to the coast, in cells: above zero on land,
 *  below zero in the water and never beyond `reach`. Only for the cells of the
 *  rectangle; it looks around it as far as `reach`. */
export function coastDistance(land: Uint8Array, w: number, h: number, out: Float32Array, rect: { x0: number; y0: number; x1: number; y1: number }, reach: number) {
    const x0 = Math.max(0, rect.x0 - reach);
    const y0 = Math.max(0, rect.y0 - reach);
    const x1 = Math.min(w, rect.x1 + reach);
    const y1 = Math.min(h, rect.y1 + reach);
    const cw = x1 - x0;
    const ch = y1 - y0;
    if (cw <= 0 || ch <= 0) return;
    const size = cw * ch;
    const side = Math.max(cw, ch);
    if (room.outer.length < size) room = { ...room, outer: new Float64Array(size), inner: new Float64Array(size) };
    if (room.f.length < side) room = { ...room, f: new Float64Array(side), z: new Float64Array(side + 1), v: new Uint32Array(side) };
    const { outer, inner } = room;

    for (let y = 0; y < ch; y++) {
        let i = y * cw;
        let j = (y + y0) * w + x0;
        for (let x = 0; x < cw; x++, i++, j++) {
            const a = land[j] / 255;
            // A cell that the coast crosses says by how much.
            outer[i] = a >= 1 ? 0 : a <= 0 ? FAR : Math.max(0, 0.5 - a) ** 2;
            inner[i] = a >= 1 ? FAR : a <= 0 ? 0 : Math.max(0, a - 0.5) ** 2;
        }
    }
    transform(outer, cw, ch);
    transform(inner, cw, ch);

    for (let y = Math.max(0, rect.y0); y < Math.min(h, rect.y1); y++) {
        let i = (y - y0) * cw + (Math.max(0, rect.x0) - x0);
        let j = y * w + Math.max(0, rect.x0);
        for (let x = Math.max(0, rect.x0); x < Math.min(w, rect.x1); x++, i++, j++) {
            const d = Math.sqrt(inner[i]) - Math.sqrt(outer[i]);
            out[j] = d > reach ? reach : d < -reach ? -reach : d;
        }
    }
}

function transform(grid: Float64Array, w: number, h: number) {
    for (let x = 0; x < w; x++) line(grid, x, w, h);
    for (let y = 0; y < h; y++) line(grid, y * w, 1, w);
}

function line(grid: Float64Array, start: number, stride: number, n: number) {
    const { f, z, v } = room;
    v[0] = 0;
    z[0] = -FAR;
    z[1] = FAR;
    f[0] = grid[start];
    for (let q = 1, k = 0; q < n; q++) {
        f[q] = grid[start + q * stride];
        const q2 = q * q;
        let s: number;
        do {
            const r = v[k];
            s = (f[q] - f[r] + q2 - r * r) / (q - r) / 2;
        } while (s <= z[k] && --k > -1);
        k++;
        v[k] = q;
        z[k] = s;
        z[k + 1] = FAR;
    }
    for (let q = 0, k = 0; q < n; q++) {
        while (z[k + 1] < q) k++;
        const r = v[k];
        grid[start + q * stride] = f[r] + (q - r) * (q - r);
    }
}
