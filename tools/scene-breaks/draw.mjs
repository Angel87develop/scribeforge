// Small vector drawing kit for the scene break designs.
//
// Coordinates are in sixteenths of an em (16 = the size of the text), with
// (0, 0) at the middle of the design and y pointing down. A path is a list of
// commands: ["M", x, y], ["L", x, y], ["C", x1, y1, x2, y2, x, y], ["Z"].

const RAD = Math.PI / 180;

// ---- Reading SVG path text -------------------------------------------------

/** An SVG path string as M/L/C/Z commands. Supports M L H V C S Q A Z. */
export function svg(d) {
    const tokens = d.match(/[a-zA-Z]|-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?/g) ?? [];
    const out = [];
    let i = 0, x = 0, y = 0, sx = 0, sy = 0, cx = null, cy = null, cmd = "";
    const num = () => parseFloat(tokens[i++]);
    while (i < tokens.length) {
        if (/[a-zA-Z]/.test(tokens[i])) cmd = tokens[i++];
        const rel = cmd === cmd.toLowerCase();
        const ox = rel ? x : 0, oy = rel ? y : 0;
        const up = cmd.toUpperCase();
        let keep = false;
        if (up === "M") {
            x = ox + num(); y = oy + num(); sx = x; sy = y;
            out.push(["M", x, y]);
            cmd = rel ? "l" : "L";
        } else if (up === "L") { x = ox + num(); y = oy + num(); out.push(["L", x, y]);
        } else if (up === "H") { x = ox + num(); out.push(["L", x, y]);
        } else if (up === "V") { y = oy + num(); out.push(["L", x, y]);
        } else if (up === "C" || up === "S") {
            let x1, y1;
            if (up === "C") { x1 = ox + num(); y1 = oy + num(); }
            else { x1 = cx === null ? x : 2 * x - cx; y1 = cy === null ? y : 2 * y - cy; }
            cx = ox + num(); cy = oy + num();
            x = ox + num(); y = oy + num();
            out.push(["C", x1, y1, cx, cy, x, y]);
            keep = true;
        } else if (up === "Q") {
            const qx = ox + num(), qy = oy + num(), ex = ox + num(), ey = oy + num();
            out.push(["C", x + (2 / 3) * (qx - x), y + (2 / 3) * (qy - y), ex + (2 / 3) * (qx - ex), ey + (2 / 3) * (qy - ey), ex, ey]);
            x = ex; y = ey;
        } else if (up === "A") {
            const rx = num(), ry = num(), rot = num(), large = num(), sweep = num();
            const ex = ox + num(), ey = oy + num();
            out.push(...arcTo(x, y, rx, ry, rot, large, sweep, ex, ey));
            x = ex; y = ey;
        } else if (up === "Z") { out.push(["Z"]); x = sx; y = sy;
        } else throw new Error(`unsupported path command ${cmd} in ${d}`);
        if (!keep) { cx = null; cy = null; }
    }
    return out;
}

/** SVG elliptical arc as cubic curves. */
function arcTo(x0, y0, rx, ry, rot, large, sweep, x1, y1) {
    const p = rot * RAD, c = Math.cos(p), s = Math.sin(p);
    const dx = (x0 - x1) / 2, dy = (y0 - y1) / 2;
    const xp = c * dx + s * dy, yp = -s * dx + c * dy;
    const l = (xp * xp) / (rx * rx) + (yp * yp) / (ry * ry);
    if (l > 1) { rx *= Math.sqrt(l); ry *= Math.sqrt(l); }
    const n = rx * rx * ry * ry - rx * rx * yp * yp - ry * ry * xp * xp;
    const k = (large === sweep ? -1 : 1) * Math.sqrt(Math.max(0, n / (rx * rx * yp * yp + ry * ry * xp * xp)));
    const cxp = (k * rx * yp) / ry, cyp = (-k * ry * xp) / rx;
    const cx = c * cxp - s * cyp + (x0 + x1) / 2, cy = s * cxp + c * cyp + (y0 + y1) / 2;
    const a0 = Math.atan2((yp - cyp) / ry, (xp - cxp) / rx);
    let da = Math.atan2((-yp - cyp) / ry, (-xp - cxp) / rx) - a0;
    if (sweep && da < 0) da += 2 * Math.PI;
    if (!sweep && da > 0) da -= 2 * Math.PI;
    const steps = Math.ceil(Math.abs(da) / (Math.PI / 2) - 1e-9);
    const out = [];
    const at = (a) => [cx + rx * Math.cos(a) * c - ry * Math.sin(a) * s, cy + rx * Math.cos(a) * s + ry * Math.sin(a) * c];
    const der = (a) => [-rx * Math.sin(a) * c - ry * Math.cos(a) * s, -rx * Math.sin(a) * s + ry * Math.cos(a) * c];
    for (let i = 0; i < steps; i++) {
        const a = a0 + (da * i) / steps, b = a0 + (da * (i + 1)) / steps;
        const t = (4 / 3) * Math.tan((b - a) / 4);
        const [px, py] = at(a), [qx, qy] = at(b), [ux, uy] = der(a), [vx, vy] = der(b);
        out.push(["C", px + t * ux, py + t * uy, qx - t * vx, qy - t * vy, qx, qy]);
    }
    return out;
}

// ---- Moving things ---------------------------------------------------------

export function map(path, fn) {
    return path.map((c) => {
        const out = [c[0]];
        for (let i = 1; i < c.length; i += 2) out.push(...fn(c[i], c[i + 1]));
        return out;
    });
}
/** The same path drawn backwards. */
function reverse(p) {
    const subs = [];
    for (const c of p) {
        if (c[0] === "M") subs.push([]);
        subs.at(-1).push(c);
    }
    return subs.flatMap((sub) => {
        const closed = sub.at(-1)[0] === "Z";
        const cmds = closed ? sub.slice(0, -1) : sub;
        const out = [["M", ...cmds.at(-1).slice(-2)]];
        for (let i = cmds.length - 1; i > 0; i--) {
            const [x, y] = cmds[i - 1].slice(-2), c = cmds[i];
            out.push(c[0] === "C" ? ["C", c[3], c[4], c[1], c[2], x, y] : ["L", x, y]);
        }
        return closed ? [...out, ["Z"]] : out;
    });
}
export const move = (p, dx, dy = 0) => map(p, (x, y) => [x + dx, y + dy]);
export const scale = (p, sx, sy = sx) => {
    const out = map(p, (x, y) => [x * sx, y * sy]);
    // A mirror image runs the other way round; put it back, or it would cut
    // a hole where it overlaps the original.
    return sx * sy < 0 ? reverse(out) : out;
};
export const turn = (p, deg, cx = 0, cy = 0) => {
    const c = Math.cos(deg * RAD), s = Math.sin(deg * RAD);
    return map(p, (x, y) => [cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c]);
};
export const flipX = (p) => scale(p, -1, 1);
export const flipY = (p) => scale(p, 1, -1);
/** The path and its mirror image. */
export const pair = (p) => [...p, ...flipX(p)];
/** `n` copies around the origin. */
export const around = (n, p, from = 0) => Array.from({ length: n }, (_, i) => turn(p, from + (360 * i) / n)).flat();

// ---- Shapes ----------------------------------------------------------------

export const ellipse = (cx, cy, rx, ry = rx) => svg(`M${cx - rx} ${cy}A${rx} ${ry} 0 1 1 ${cx + rx} ${cy}A${rx} ${ry} 0 1 1 ${cx - rx} ${cy}Z`);
export const circle = (cx, cy, r) => ellipse(cx, cy, r, r);
export const rect = (x, y, w, h) => svg(`M${x} ${y}h${w}v${h}h${-w}z`);
/** A rule centred on (cx, cy). */
export const rule = (cx, cy, w, h) => rect(cx - w / 2, cy - h / 2, w, h);
export const poly = (...pts) => [...pts.map(([x, y], i) => [i ? "L" : "M", x, y]), ["Z"]];
export const diamond = (cx, cy, rx, ry = rx) => poly([cx, cy - ry], [cx + rx, cy], [cx, cy + ry], [cx - rx, cy]);
/** A star with straight sides; `r` is the inner radius. */
export const star = (cx, cy, n, R, r, deg = -90) =>
    poly(...Array.from({ length: n * 2 }, (_, i) => {
        const a = (deg + (180 * i) / n) * RAD, k = i % 2 ? r : R;
        return [cx + k * Math.cos(a), cy + k * Math.sin(a)];
    }));
/** A star whose sides curve in towards the middle. */
export const sparkle = (cx, cy, n, R, r, deg = -90) => {
    const at = (k, a) => [cx + k * Math.cos(a * RAD), cy + k * Math.sin(a * RAD)];
    const out = [["M", ...at(R, deg)]];
    for (let i = 0; i < n; i++) {
        const a = deg + (360 * i) / n, m = a + 180 / n, b = a + 360 / n;
        out.push(["C", ...at(r * 1.1, a + 12), ...at(r, m - 10), ...at(r, m)]);
        out.push(["C", ...at(r, m + 10), ...at(r * 1.1, b - 12), ...at(R, b)]);
    }
    return [...out, ["Z"]];
};
/** A pointed leaf that starts at (x, y) and points towards `deg`. */
export const leaf = (x, y, len, w, deg, belly = 0.45) =>
    move(turn(svg(`M0 0C${len * belly * 0.6} ${-w * 0.75} ${len * (belly + 0.2)} ${-w * 0.6} ${len} 0C${len * (belly + 0.2)} ${w * 0.6} ${len * belly * 0.6} ${w * 0.75} 0 0Z`), deg), x, y);
/** A round-ended petal. */
export const petal = (x, y, len, w, deg) =>
    move(turn(svg(`M0 0C${len * 0.25} ${-w * 0.35} ${len * 0.5} ${-w * 0.62} ${len * 0.78} ${-w * 0.48}C${len * 1.07} ${-w * 0.3} ${len * 1.07} ${w * 0.3} ${len * 0.78} ${w * 0.48}C${len * 0.5} ${w * 0.62} ${len * 0.25} ${w * 0.35} 0 0Z`), deg), x, y);
export const heart = (cx, cy, s) =>
    move(scale(svg("M0 9C-3-1-10 1-10-5C-10-9-7-10.500-4.800-10.500C-2.400-10.500-.7-9 0-7C.7-9 2.400-10.500 4.800-10.500C7-10.500 10-9 10-5C10 1 3-1 0 9Z"), s / 20), cx, cy);
/** Drop with its point up. */
export const drop = (cx, cy, r, h) => svg(`M${cx} ${cy - h}C${cx + r * 0.3} ${cy - h * 0.45} ${cx + r} ${cy - r * 0.7} ${cx + r} ${cy}A${r} ${r} 0 0 1 ${cx - r} ${cy}C${cx - r} ${cy - r * 0.7} ${cx - r * 0.3} ${cy - h * 0.45} ${cx} ${cy - h}Z`);
/** Open arc, for lines. */
export const arc = (cx, cy, r, from, to, ry = r) => {
    const p = (a) => `${cx + r * Math.cos(a * RAD)} ${cy + ry * Math.sin(a * RAD)}`;
    const mid = (from + to) / 2, s = to > from ? 1 : 0;
    return svg(`M${p(from)}A${r} ${ry} 0 0 ${s} ${p(mid)}A${r} ${ry} 0 0 ${s} ${p(to)}`);
};
export const seg = (x0, y0, x1, y1) => [["M", x0, y0], ["L", x1, y1]];

// ---- Pen strokes -----------------------------------------------------------

/** Smooth curve through points (Catmull-Rom), as a path. */
export function through(pts, closed = false) {
    const n = pts.length;
    const at = (i) => (closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]);
    const out = [["M", pts[0][0], pts[0][1]]];
    for (let i = 0; i < (closed ? n : n - 1); i++) {
        const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
        out.push(["C", b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (d[0] - b[0]) / 6, c[1] - (d[1] - b[1]) / 6, c[0], c[1]]);
    }
    if (closed) out.push(["Z"]);
    return out;
}

/**
 * Points of a pen that starts at (x, y) heading `deg` and then makes the
 * given moves: [length, turn in degrees, width at the end]. The curve bends
 * evenly, so moves join smoothly. Returns [x, y, width] points.
 */
export function pen(x, y, deg, width, moves) {
    const pts = [[x, y, width]];
    let a = deg, w = width, bend = 0;
    for (const [len, by, to = w] of moves) {
        // Ease from the previous bend into this one.
        const n = Math.max(2, Math.ceil(Math.max(Math.abs(by) / 24, len / 14)));
        const sub = n * 6;
        const rate = by / len;
        let acc = 0;
        const rates = Array.from({ length: sub }, (_, i) => {
            const t = Math.min(1, ((i + 0.5) / sub) * 3);
            return bend + (rate - bend) * t;
        });
        const sum = rates.reduce((s, r) => s + (r * len) / sub, 0);
        for (let i = 0; i < sub; i++) {
            const step = len / sub;
            const turnBy = rates[i] * step + (by - sum) / sub;
            a += turnBy / 2;
            x += step * Math.cos(a * RAD);
            y += step * Math.sin(a * RAD);
            a += turnBy / 2;
            acc = (i + 1) / sub;
            if ((i + 1) % 6 === 0) pts.push([x, y, w + (to - w) * acc]);
        }
        w = to;
        bend = rate;
    }
    return pts;
}

/** A coil that keeps turning while it tightens: more moves for `pen`. */
export const coil = (r, turns, side = 1, w0 = 1.2, w1 = 1.2, end = 0.22) => {
    const n = Math.max(2, Math.round(turns * 5));
    return Array.from({ length: n }, (_, i) => {
        const t = (i + 0.5) / n, rad = r * (1 - (1 - end) * t), by = (360 * turns) / n;
        return [rad * by * RAD, by * side, w0 + (w1 - w0) * ((i + 1) / n)];
    });
};

/** Filled stroke whose width follows the third value of every point. */
export function brush(pts) {
    const left = [], right = [];
    for (let i = 0; i < pts.length; i++) {
        const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
        const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
        const h = Math.max(0.12, pts[i][2] ?? 1) / 2;
        left.push([pts[i][0] + (dy / l) * h, pts[i][1] - (dx / l) * h]);
        right.push([pts[i][0] - (dy / l) * h, pts[i][1] + (dx / l) * h]);
    }
    const [head, back] = [through(left), through(right.reverse())];
    const end = back[0].slice(1);
    return [...head, ["L", ...end], ...back.slice(1), ["Z"]];
}
/** `pen` + `brush` in one go. */
export const stroke = (x, y, deg, width, moves) => brush(pen(x, y, deg, width, moves));
/** Where a pen ends, to put a dot or a leaf there: [x, y]. */
export const tip = (x, y, deg, width, moves) => pen(x, y, deg, width, moves).at(-1);
/** Place and heading at a fraction `t` of some points: {x, y, deg}. */
export function at(pts, t) {
    const lens = [0];
    for (let i = 1; i < pts.length; i++) lens.push(lens[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const want = lens.at(-1) * t;
    let i = 1;
    while (i < pts.length - 1 && lens[i] < want) i++;
    const [a, b] = [pts[i - 1], pts[i]];
    const k = (want - lens[i - 1]) / (lens[i] - lens[i - 1] || 1);
    return { x: a[0] + (b[0] - a[0]) * k, y: a[1] + (b[1] - a[1]) * k, deg: Math.atan2(b[1] - a[1], b[0] - a[0]) / RAD };
}
/** Leaves on alternate sides of a stem: `n` of them between `from` and `to`. */
export const leaves = (pts, n, len, w, angle, { from = 0.12, to = 0.97, small = 0.6, shape = leaf, both = false } = {}) =>
    Array.from({ length: n }, (_, i) => {
        const t = n === 1 ? from : from + ((to - from) * i) / (n - 1);
        const { x, y, deg } = at(pts, t), k = 1 - (1 - small) * (i / Math.max(1, n - 1));
        const one = (side) => shape(x, y, len * k, w * k, deg + angle * side);
        return both ? [...one(1), ...one(-1)] : one(i % 2 ? 1 : -1);
    }).flat();
/** A horizontal rule that is thick at one end and thin at the other. */
export const taper = (x0, x1, y, w0, w1 = 0.2) => poly([x0, y - w0 / 2], [x1, y - w1 / 2], [x1, y + w1 / 2], [x0, y + w0 / 2]);
/** A rule that swells in the middle. */
export const swell = (cx, cy, w, h) => svg(`M${cx - w / 2} ${cy}Q${cx} ${cy - h} ${cx + w / 2} ${cy}Q${cx} ${cy + h} ${cx - w / 2} ${cy}Z`);

// ---- Building a design -----------------------------------------------------

/** Filled shapes. */
export const fill = (...paths) => ({ path: paths.flat() });
/** Filled shapes where the overlaps are cut out. */
export const cut = (...paths) => ({ path: paths.flat(), even: true });
/** Lines of one width, with round ends. */
export const line = (width, ...paths) => ({ path: paths.flat(), width });
/** Move, turn or mirror finished parts together. */
export const place = (parts, fn) => parts.map((p) => ({ ...p, path: fn(p.path) }));

/** Exact extent of a path, sampling the curves. */
function bounds(parts) {
    let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
    for (const part of parts) {
        const pad = (part.width ?? 0) / 2;
        let x = 0, y = 0;
        const see = (a, b) => {
            x0 = Math.min(x0, a - pad); x1 = Math.max(x1, a + pad);
            y0 = Math.min(y0, b - pad); y1 = Math.max(y1, b + pad);
        };
        for (const c of part.path) {
            if (c[0] === "C") {
                for (let i = 1; i <= 16; i++) {
                    const t = i / 16, u = 1 - t;
                    see(
                        u * u * u * x + 3 * u * u * t * c[1] + 3 * u * t * t * c[3] + t * t * t * c[5],
                        u * u * u * y + 3 * u * u * t * c[2] + 3 * u * t * t * c[4] + t * t * t * c[6],
                    );
                }
            } else if (c[0] !== "Z") see(c[1], c[2]);
            if (c[0] !== "Z") [x, y] = c.slice(-2);
        }
    }
    return [x0, y0, x1, y1];
}

/** Units per em in the generated file. */
export const EM = 400;

/** A design ready to be written: sizes and coordinates as whole numbers. */
export function build({ id, name, group, parts }) {
    const k = EM / 16;
    const [x0, y0, x1, y1] = bounds(parts);
    // Centred sideways on the middle of the drawing.
    const half = Math.max(-x0, x1) + 0.2, top = y0 - 0.2;
    const n = (v) => Math.round(v * k);
    return {
        id,
        name,
        group,
        w: n(half * 2),
        h: n(y1 + 0.2 - top),
        parts: parts.map((p) => ({
            d: p.path.map((c) => c[0] + c.slice(1).map((v, i) => n(i % 2 ? v - top : v + half)).join(" ")).join(""),
            ...(p.width ? { s: n(p.width) } : {}),
            ...(p.even ? { e: 1 } : {}),
        })),
    };
}
