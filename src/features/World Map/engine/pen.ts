/// The pen that draws everything that stands on a map. A drawing is written
/// once and the pen gives it the look of the style of the map: painted, in
/// ink on parchment, flat as in an atlas, or golden on a night chart.
///
/// A drawing uses its own measure: about 100 wide, with its foot at 0,0 and y
/// growing downwards, so what stands up has negative y.

import type { Rng } from "./random";

export type P = readonly [x: number, y: number];

/** What a part of a drawing is made of. Each look gives it a colour. */
export type Stuff =
    | "stone"
    | "stoneDark"
    | "snow"
    | "earth"
    | "lava"
    | "leaf"
    | "leafDark"
    | "pine"
    | "trunk"
    | "dry"
    | "wall"
    | "wallDark"
    | "roof"
    | "roofDark"
    | "thatch"
    | "wood"
    | "sail"
    | "gold"
    | "water"
    | "sand"
    | "bone"
    | "cloth"
    | "dark"
    | "glass"
    | "fire"
    | "skin";

export interface Look {
    id: "paint" | "ink" | "flat" | "gold";
    line: string;
    /** Width of the line, for a drawing 100 wide. */
    width: number;
    /** How uneven the line is: 0 for one made with a ruler. */
    hand: number;
    /** How much the light changes a colour. */
    light: number;
    /** Shade with lines instead of with a darker colour. */
    hatch: boolean;
    colors: Record<Stuff, string>;
}

const PAINT: Record<Stuff, string> = {
    stone: "#b0a491",
    stoneDark: "#7d7264",
    snow: "#f4f6f7",
    earth: "#9c8a5c",
    lava: "#e2562a",
    leaf: "#6d8b41",
    leafDark: "#4d6c35",
    pine: "#3f6343",
    trunk: "#6b4e34",
    dry: "#b39a5a",
    wall: "#e4d6b8",
    wallDark: "#b9aa8d",
    roof: "#b3563a",
    roofDark: "#5d6b7c",
    thatch: "#c39c52",
    wood: "#8f6a42",
    sail: "#f1e6cd",
    gold: "#dcab3c",
    water: "#6fa6b5",
    sand: "#dcc48b",
    bone: "#ece3cd",
    cloth: "#a5343a",
    dark: "#3b2f28",
    glass: "#8fb9c9",
    fire: "#f0a13a",
    skin: "#7c9a72",
};

/** The colours of a painting seen through old paper. */
const wash = (paper: string, amount: number, only: Partial<Record<Stuff, string>> = {}): Record<Stuff, string> =>
    Object.fromEntries(
        (Object.keys(PAINT) as Stuff[]).map((k) => [k, only[k] ?? mix(paper, PAINT[k], amount)]),
    ) as Record<Stuff, string>;

export const LOOKS: Record<Look["id"], Look> = {
    paint: { id: "paint", line: "#3a2c20", width: 1.5, hand: 1, light: 1, hatch: false, colors: PAINT },
    ink: {
        id: "ink",
        line: "#4a3320",
        width: 1.55,
        hand: 1.25,
        light: 0.35,
        hatch: true,
        colors: wash("#eddcb6", 0.13, { dark: "#5b412a", snow: "#f4e8cb", cloth: "#b98a6d", lava: "#c08a62", fire: "#d9ac74" }),
    },
    flat: { id: "flat", line: "#4b5560", width: 1.1, hand: 0, light: 0.45, hatch: false, colors: wash("#ffffff", 0.78) },
    gold: {
        id: "gold",
        line: "#e2c27a",
        width: 1.35,
        hand: 0.8,
        light: 0.25,
        hatch: true,
        colors: wash("#16233c", 0.1, { dark: "#d8b871", snow: "#24344f", gold: "#5b5132", fire: "#8a6f3a", lava: "#7a5a35" }),
    },
};

/** A colour between two: 0 is the first one. */
export function mix(a: string, b: string, k: number): string {
    const x = parseInt(a.slice(1), 16);
    const y = parseInt(b.slice(1), 16);
    const channel = (shift: number) => {
        const from = (x >> shift) & 255;
        return Math.round(from + (((y >> shift) & 255) - from) * k);
    };
    return `#${((1 << 24) | (channel(16) << 16) | (channel(8) << 8) | channel(0)).toString(16).slice(1)}`;
}

export const alpha = (hex: string, a: number): string => {
    const n = parseInt(hex.slice(1), 16);
    return `rgba(${n >> 16}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
};

export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const between = (a: P, b: P, k: number): P => [lerp(a[0], b[0], k), lerp(a[1], b[1], k)];

/** A curve through all the points. */
export function smooth(points: readonly P[], closed = false, steps = 6): P[] {
    if (points.length < 3) return [...points];
    const n = points.length;
    const at = (i: number) => (closed ? points[(i + n) % n] : points[Math.min(n - 1, Math.max(0, i))]);
    const out: P[] = [];
    const last = closed ? n : n - 1;
    for (let i = 0; i < last; i++) {
        const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
        for (let s = 0; s < steps; s++) {
            const t = s / steps;
            const t2 = t * t;
            const t3 = t2 * t;
            const spline = (k: 0 | 1) =>
                0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t2 + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t3);
            out.push([spline(0), spline(1)]);
        }
    }
    if (!closed) out.push(points[n - 1]);
    return out;
}

interface FillOptions {
    /** Colour of the bottom, for a change from top to bottom. */
    to?: string;
    /** How see-through the bottom is: 1 for not at all. */
    fade?: number;
    line?: number | false;
    open?: boolean;
    a?: number;
}

export class Pen {
    constructor(
        readonly c: CanvasRenderingContext2D,
        readonly look: Look,
        readonly r: Rng,
        /** Pixels for each unit of the drawing: details too small to be seen
         *  are left out. */
        readonly px: number,
        /** The colour chosen by the user for this thing, if any. */
        private readonly own: { color: string; on: ReadonlySet<Stuff> } | null = null,
    ) {
        c.lineJoin = "round";
        c.lineCap = "round";
    }

    /** True when something this big can be told on screen. */
    sees(size: number): boolean {
        return size * this.px > 1.4;
    }

    color(stuff: Stuff): string {
        const { own, look } = this;
        if (!own?.on.has(stuff)) return look.colors[stuff];
        // The darker one of two that go together stays darker.
        const c = stuff.endsWith("Dark") ? mix(own.color, "#000000", 0.28) : own.color;
        return look.id === "paint" ? c : look.id === "flat" ? mix("#ffffff", c, 0.85) : mix(look.colors[stuff], c, 0.5);
    }

    lighter(color: string, k = 0.25): string {
        return mix(color, "#fff6df", k * this.look.light);
    }
    darker(color: string, k = 0.3): string {
        return mix(color, this.look.id === "flat" ? "#56616e" : "#2d2018", k * this.look.light);
    }

    // ---- Outlines ----------------------------------------------------------

    /** A broken line from one point to another, as the edge of a rock. */
    jag(a: P, b: P, amount: number, depth = 4): P[] {
        const walk = (p: P, q: P, size: number, left: number): P[] => {
            if (left === 0) return [p];
            const dx = q[0] - p[0];
            const dy = q[1] - p[1];
            const len = Math.hypot(dx, dy) || 1;
            const k = this.r.in(0.36, 0.64);
            const off = this.r.off(size * len);
            const m: P = [p[0] + dx * k - (dy / len) * off, p[1] + dy * k + (dx / len) * off];
            return [...walk(p, m, size * 0.82, left - 1), ...walk(m, q, size * 0.82, left - 1)];
        };
        return [...walk(a, b, amount, depth), b];
    }

    /** A round outline with bumps, as the top of a tree. */
    blob(x: number, y: number, rx: number, ry: number, bumps: number, amount: number): P[] {
        const { r } = this;
        const start = r.in(0, 6.28);
        const points: P[] = [];
        const heights = Array.from({ length: bumps }, () => r.in(0.75, 1.1));
        const steps = bumps * 6;
        for (let i = 0; i < steps; i++) {
            const a = start + (i / steps) * Math.PI * 2;
            const k = (i % 6) / 6;
            const bump = Math.sqrt(Math.max(0, 1 - (k * 2 - 1) ** 2)) * heights[Math.floor(i / 6)];
            const d = 1 - amount + amount * bump;
            points.push([x + Math.cos(a) * rx * d, y + Math.sin(a) * ry * d]);
        }
        return points;
    }

    oval(x: number, y: number, rx: number, ry = rx, from = 0, to = Math.PI * 2): P[] {
        const steps = Math.max(8, Math.ceil((Math.abs(to - from) / 6.28) * 28));
        return Array.from({ length: steps + 1 }, (_, i): P => {
            const a = from + ((to - from) * i) / steps;
            return [x + Math.cos(a) * rx, y + Math.sin(a) * ry];
        });
    }

    box(x: number, y: number, w: number, h: number): P[] {
        return [
            [x, y],
            [x + w, y],
            [x + w, y + h],
            [x, y + h],
        ];
    }

    // ---- Drawing -------------------------------------------------------------

    private trace(points: readonly P[], closed: boolean) {
        const { c } = this;
        c.beginPath();
        points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
        if (closed) c.closePath();
    }

    /** A shape with its colour and its outline. */
    fill(points: readonly P[], stuff: Stuff | string, { to, fade = 1, line = 1, open = false, a = 1 }: FillOptions = {}) {
        const { c } = this;
        const color = stuff.startsWith("#") ? stuff : this.color(stuff as Stuff);
        this.trace(points, true);
        if (to || fade < 1) {
            const ys = points.map((p) => p[1]);
            const top = Math.min(...ys);
            const low = Math.max(...ys);
            const g = c.createLinearGradient(0, top, 0, low);
            g.addColorStop(0, alpha(color, a));
            g.addColorStop(0.55, alpha(to ? mix(color, to, 0.4) : color, a * lerp(1, fade, 0.1)));
            g.addColorStop(1, alpha(to ?? color, a * fade));
            c.fillStyle = g;
        } else c.fillStyle = alpha(color, a);
        c.fill();
        if (line) this.line(points, line, { closed: !open, even: true });
    }

    /** A line of the pen. Uneven and thinner at its ends, unless `even`. */
    line(points: readonly P[], width = 1, { closed = false, even = false, color = this.look.line, a = 1 } = {}) {
        const { c, look } = this;
        // Never so thin that it cannot be seen: it turns fainter instead, and
        // small drawings do not turn black.
        const wanted = look.width * width;
        const w = Math.max(0.8 / this.px, wanted);
        c.strokeStyle = c.fillStyle = alpha(color, a * Math.max(0.3, Math.min(1, Math.pow(wanted / w, 0.75))));
        if (even || look.hand === 0 || w * this.px < 1.1 || points.length < 3) {
            this.trace(points, closed);
            c.lineWidth = w;
            c.stroke();
            return;
        }
        const n = points.length;
        const phase = this.r.in(0, 9);
        const left: P[] = [];
        const right: P[] = [];
        for (let i = 0; i < n; i++) {
            const a0 = points[Math.max(0, i - 1)];
            const b0 = points[Math.min(n - 1, i + 1)];
            const dx = b0[0] - a0[0];
            const dy = b0[1] - a0[1];
            const len = Math.hypot(dx, dy) || 1;
            const k = i / (n - 1);
            const taper = Math.min(1, Math.sin(Math.PI * Math.min(0.97, Math.max(0.03, k))) * 1.7);
            const half = (w / 2) * (taper * 0.8 + 0.25) * (1 + 0.28 * look.hand * Math.sin(phase + i * 0.9));
            left.push([points[i][0] - (dy / len) * half, points[i][1] + (dx / len) * half]);
            right.push([points[i][0] + (dy / len) * half, points[i][1] - (dx / len) * half]);
        }
        this.trace([...left, ...right.reverse()], true);
        c.fill();
    }

    /** Darken the part of a shape that gets no light: with a colour or, in
     *  ink, with lines. */
    shade(shape: readonly P[], part: readonly P[], { k = 0.3, angle = 0.9, gap = 4.4, fade = 1 } = {}) {
        const { c, look } = this;
        c.save();
        this.trace(shape, true);
        c.clip();
        if (look.hatch) {
            if (this.sees(gap * 0.75)) {
                this.trace(part, true);
                c.clip();
                const xs = part.map((p) => p[0]);
                const ys = part.map((p) => p[1]);
                const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
                const reach = y1 - y0 + 4;
                const lean = Math.cos(angle) * reach;
                for (let x = x0 - Math.abs(lean); x < x1 + Math.abs(lean); x += gap * this.r.in(0.75, 1.25)) {
                    const bow = this.r.off(1.4);
                    this.line([[x, y0 - 2], [x + lean / 2 + bow, (y0 + y1) / 2], [x + lean, y1 + 2]], 0.55, { a: 0.8 });
                }
            } else {
                this.trace(part, true);
                c.fillStyle = alpha(look.line, 0.22);
                c.fill();
            }
        } else {
            this.trace(part, true);
            const color = look.id === "flat" ? "#3a4756" : "#33231a";
            if (fade < 1) {
                const ys = part.map((p) => p[1]);
                const g = c.createLinearGradient(0, Math.min(...ys), 0, Math.max(...ys));
                g.addColorStop(0, alpha(color, k));
                g.addColorStop(1, alpha(color, k * fade));
                c.fillStyle = g;
            } else c.fillStyle = alpha(color, k);
            c.fill();
        }
        c.restore();
    }

    /** Light on a part of a shape. Not in ink, where the paper is the light. */
    shine(shape: readonly P[], part: readonly P[], k = 0.22) {
        const { c, look } = this;
        if (look.hatch) return;
        c.save();
        this.trace(shape, true);
        c.clip();
        this.trace(part, true);
        c.fillStyle = alpha("#fff3d4", k);
        c.fill();
        c.restore();
    }

    /** What a thing leaves on the ground to its right. */
    ground(x: number, y: number, rx: number, ry: number, k = 0.28) {
        const { c, look } = this;
        if (look.id === "gold" || look.id === "flat") return;
        c.save();
        c.translate(x, y);
        c.scale(1, ry / rx);
        const g = c.createRadialGradient(0, 0, rx * 0.2, 0, 0, rx);
        const color = look.id === "ink" ? look.line : "#23180f";
        g.addColorStop(0, alpha(color, look.id === "ink" ? k * 0.5 : k));
        g.addColorStop(1, alpha(color, 0));
        c.fillStyle = g;
        c.beginPath();
        c.arc(0, 0, rx, 0, Math.PI * 2);
        c.fill();
        c.restore();
    }

    /** Let the ground be seen through the foot of what is drawn. */
    fade(y0: number, y1: number, x = 400) {
        const { c } = this;
        c.save();
        c.globalCompositeOperation = "destination-out";
        const g = c.createLinearGradient(0, y0, 0, y1);
        g.addColorStop(0, "rgba(0,0,0,0)");
        g.addColorStop(1, "rgba(0,0,0,1)");
        c.fillStyle = g;
        c.fillRect(-x, y0, x * 2, Math.max(60, y1 - y0 + 60));
        c.restore();
    }

    /** Draw with another origin, size or lean. */
    at(x: number, y: number, size: number, draw: () => void, lean = 0) {
        const { c } = this;
        c.save();
        c.translate(x, y);
        if (lean) c.rotate(lean);
        c.scale(size, size);
        const me = this as { px: number };
        const px = this.px;
        me.px = px * Math.abs(size);
        draw();
        me.px = px;
        c.restore();
    }
}
