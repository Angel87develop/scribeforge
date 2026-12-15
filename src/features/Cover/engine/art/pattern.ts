/// Patterns: waves, wallpaper, marbled paper, cut paper and cloth.

import { mix, rgb } from "../color";
import { GARDEN } from "./garden";
import { clamp, curve, dots, leaf, lerp, ramp, rngOf, type Art, type P, type Scene } from "./scene";

/** Fans one over another, as the waves of the Japanese cloths. */
function waves(s: Scene) {
    const { c, w, h, front, colors, r, scale } = s;
    const [deep, main, second, foam] = colors;
    c.fillStyle = deep;
    c.fillRect(0, 0, w, h);
    const radius = (front.w / Math.max(3, Math.round(6 / scale))) * 0.5;
    const rows = Math.ceil((h + radius * 2) / (radius * 0.5));
    const first = front.x % (radius * 2);
    for (let row = 0; row <= rows; row++) {
        const y = row * radius * 0.5;
        for (let x = first - radius * 4 + (row % 2) * radius; x < w + radius; x += radius * 2) {
            const kind = r();
            const color = kind < 0.12 ? foam : kind < 0.4 ? second : main;
            const rings = 4;
            for (let i = 0; i < rings; i++) {
                const k = 1 - i / rings;
                c.beginPath();
                c.arc(x, y, radius * k, 0, Math.PI * 2);
                c.fillStyle = deep;
                c.fill();
                c.beginPath();
                c.arc(x, y, radius * (k - 0.07), 0, Math.PI * 2);
                c.fillStyle = i % 2 ? mix(deep, color, 0.82) : color;
                c.fill();
            }
        }
    }
}

/** A motif of leaves, the same at both sides, repeated like a wallpaper. */
function damask(s: Scene) {
    const { c, w, h, front, colors, seed, scale } = s;
    const [ground, motif] = colors;
    c.fillStyle = ground;
    c.fillRect(0, 0, w, h);
    const wide = front.w / Math.max(2, Math.round(4 / scale));
    const tall = wide * 1.6;
    const r = rngOf(seed);
    // What changes with the seed: how the leaves open.
    const open = Array.from({ length: 9 }, () => r.in(0.82, 1.18));
    const draw = (x: number, y: number) => {
        const u = wide / 100;
        c.save();
        c.translate(x, y);
        c.scale(u, u);
        for (const side of [1, -1]) {
            c.save();
            c.scale(side, 1);
            // The fan on top, the arms and what hangs from them.
            for (let i = 0; i < 5; i++) leaf(c, [0, -14], -Math.PI / 2 + i * 0.36 * open[0], 46 - i * 5 * open[1], 13, motif);
            leaf(c, [2, 4], -0.35 * open[2], 44, 17, motif);
            leaf(c, [30, -6], -1.25 * open[3], 21, 10, motif);
            leaf(c, [34, -8], 0.35 * open[4], 17, 9, motif);
            for (let i = 0; i < 4; i++) leaf(c, [0, 16], Math.PI / 2 - i * 0.42 * open[5], 44 - i * 8, 11, motif);
            leaf(c, [0, 62], 0.5 * open[6], 24, 9, motif);
            leaf(c, [0, 62], 1.1 * open[7], 17, 8, motif);
            c.strokeStyle = motif;
            c.lineWidth = 1.7;
            c.lineCap = "round";
            c.beginPath();
            c.moveTo(0, 70);
            c.bezierCurveTo(26, 66, 44, 46, 34, 30);
            c.bezierCurveTo(28, 21, 17, 30, 23, 36);
            c.moveTo(0, -66);
            c.bezierCurveTo(22, -58, 46, -48, 47, -26);
            c.bezierCurveTo(47, -14, 35, -18, 38, -25);
            c.stroke();
            c.beginPath();
            c.arc(47, 18 * open[8], 2.6, 0, Math.PI * 2);
            c.arc(40, -34, 2, 0, Math.PI * 2);
            c.fillStyle = motif;
            c.fill();
            c.restore();
        }
        c.fillStyle = ground;
        c.beginPath();
        c.ellipse(0, 2, 6.4, 11, 0, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = motif;
        c.beginPath();
        c.ellipse(0, 2, 3.4, 7, 0, 0, Math.PI * 2);
        c.fill();
        c.restore();
    };
    const first = (front.x + front.w / 2) % wide;
    for (let column = 0, x = first - wide; x < w + wide; x += wide / 2, column++) {
        for (let y = h / 2 - Math.ceil(h / tall) * tall + (column % 2 ? tall / 2 : 0); y < h + tall; y += tall) draw(x, y);
    }
}

/** Marbled paper, the one of the old endpapers. */
function marble(s: Scene) {
    const { colors, noise, scale } = s;
    const color = ramp([...colors, colors[0]]);
    const vein = rgb(mix(colors[0], "#000000", 0.45));
    const f = 0.42 / scale;
    // Without the small bumps: ink on water has none.
    const soft = (x: number, y: number) => (noise.at(x, y) + noise.at(x + 3.1, y + 1.7) + noise.at(x - 1.9, y + 3.3) + noise.at(x + 1.3, y - 2.9)) / 4;
    dots(
        s,
        (x, y, out) => {
            const [u, v] = [x * f, y * f];
            const a = soft(u * 0.9, v * 0.9 + 90) * 62;
            const b = soft(u * 0.9 + 200, v * 0.9) * 62;
            const p = soft(u * 0.7 + a * 1.25, v * 0.7 + b * 1.25);
            const q = p * 13 + noise.at(u * 5, v * 5) * 0.12;
            const t = q - Math.floor(q);
            color(Math.round(t * 5) / 5 + (t * 5 - Math.round(t * 5)) * 0.35, out);
            // A dark line where each colour meets the first one.
            const edge = Math.exp(-((Math.min(t, 1 - t) / 0.05) ** 2)) * 0.7;
            for (let i = 0; i < 3; i++) out[i] += (vein[i] - out[i]) * edge;
        },
        8,
    );
}

/** Sheets of paper with a hole, one over another. */
function cutouts(s: Scene) {
    const { c, w, h, cx, front, colors, noise, scale, k } = s;
    const color = ramp([...colors].reverse());
    const out = new Float32Array(4);
    const layers = 8;
    const at: P = [cx + front.w * 0.03, h * 0.53];
    const tone = (i: number) => {
        color(i / (layers - 1), out);
        return `rgb(${out[0] | 0},${out[1] | 0},${out[2] | 0})`;
    };
    c.fillStyle = tone(0);
    c.fillRect(0, 0, w, h);
    for (let i = 1; i < layers; i++) {
        const size = front.w * lerp(0.13, 0.86, (i / (layers - 1)) ** 1.15) * scale;
        const points: P[] = Array.from({ length: 90 }, (_, n) => {
            const a = (n / 90) * Math.PI * 2;
            const bump = noise.at(Math.cos(a) * 48 + i * 11 + 100, Math.sin(a) * 48 + 100) - 0.5;
            const d = size * (1 + bump * 1.15);
            return [at[0] + Math.cos(a) * d, at[1] + Math.sin(a) * d * 1.28];
        });
        c.save();
        c.shadowColor = "rgba(0,0,0,0.42)";
        // Shadows do not follow the scale of the canvas.
        c.shadowBlur = 4.2 * k;
        c.shadowOffsetY = 1.7 * k;
        c.shadowOffsetX = 0.8 * k;
        c.fillStyle = tone(i);
        c.beginPath();
        c.rect(-30, -30, w + 60, h + 60);
        curve(c, points, true);
        c.fill("evenodd");
        c.restore();
        c.strokeStyle = "rgba(255,255,255,0.16)";
        c.lineWidth = 0.22;
        c.beginPath();
        curve(c, points, true);
        c.stroke();
    }
}

/** The cloth of the old bindings. */
function cloth(s: Scene) {
    const { c, w, h, colors, noise } = s;
    const base = rgb(colors[0]);
    const grey = (base[0] + base[1] + base[2]) / 3;
    dots(
        s,
        (x, y, out) => {
            // Threads that cross, not all as thick.
            const warp = Math.sin(x * 11.5 + noise.at(y * 3, x * 0.8) * 5);
            const weft = Math.sin(y * 11.5 + noise.at(x * 3 + 200, y * 0.8) * 5);
            const over = warp * weft > 0 ? warp : weft;
            const slub = noise.at(x * 1.2, y * 26) + noise.at(x * 26, y * 1.2 + 100) - 1;
            const worn = noise.at(x * 0.5, y * 0.5 + 300) - 0.5;
            const light = over * 7 + slub * 22 + worn * 12;
            for (let i = 0; i < 3; i++) out[i] = clamp(base[i] + light * (0.5 + grey / 320), 0, 255);
        },
        12,
    );
    const g = c.createRadialGradient(s.cx, h / 2, h * 0.2, s.cx, h / 2, h * 0.95);
    g.addColorStop(0, "rgba(255,255,255,0.05)");
    g.addColorStop(1, "rgba(0,0,0,0.2)");
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
}

export const PATTERNS: Art[] = [
    GARDEN,
    {
        id: "damask",
        name: "Damask",
        roles: ["Background", "Motif"],
        palettes: [
            ["#5a1420", "#7c2430"],
            ["#15302b", "#24483f"],
            ["#1b2138", "#2d3657"],
            ["#e9dfc9", "#d5c6a5"],
        ],
        paint: damask,
    },
    {
        id: "waves",
        name: "Waves",
        roles: ["Lines", "Waves", "Other waves", "Foam"],
        palettes: [
            ["#f3ead7", "#1f3d5c", "#3f6b86", "#c8503c"],
            ["#10222b", "#1f5c66", "#e0b45c", "#f0ead8"],
            ["#fbeee6", "#c7453b", "#e79a7c", "#26313f"],
            ["#1a1a1a", "#e6dfd0", "#a39a88", "#b8912f"],
        ],
        paint: waves,
    },
    {
        id: "marble",
        name: "Marbled paper",
        roles: ["Veins", "First colour", "Second colour", "Third colour"],
        palettes: [
            ["#1d2f45", "#f1e2c4", "#b3402f", "#d9a441"],
            ["#2a1a2e", "#e9d8d0", "#7a3b5a", "#3f6f78"],
            ["#16302a", "#efe6cb", "#4d8068", "#c98a3b"],
            ["#3a3733", "#f4efe6", "#b9b0a2", "#7d766b"],
        ],
        paint: marble,
    },
    {
        id: "cutouts",
        name: "Cut paper",
        roles: ["On top", "Second", "Third", "Fourth", "At the bottom"],
        palettes: [
            ["#12324a", "#1f6a7a", "#5fa88f", "#f0c987", "#f7efd9"],
            ["#3b1236", "#8c2f4b", "#d9664a", "#f3a85b", "#fff0c9"],
            ["#f4ece0", "#e3c9b1", "#cf8f73", "#8f4a4a", "#2f1a2a"],
            ["#1c2b24", "#35523f", "#6f8f5c", "#c8cf90", "#fbf8df"],
        ],
        paint: cutouts,
    },
    {
        id: "cloth",
        name: "Cloth",
        roles: ["Cloth"],
        palettes: [["#1f3a34"], ["#6d1a22"], ["#1f2b48"], ["#2b2724"], ["#c9b894"], ["#7a5a2c"]],
        paint: cloth,
    },
];
