/// Landscapes: mountains, a wood and dunes.

import { alpha, mix } from "../color";
import { birds, clamp, disc, glow, ground, lerp, mist, person, pine, profile, sky, type Art, type P, type Scene } from "./scene";

/** Mountains one behind another, each one lost in the mist of the next. */
function mountains(s: Scene) {
    const { c, h, front, colors, r, noise, scale } = s;
    const [top, low, light, far, near] = colors;
    sky(s, [
        [0, top],
        [0.34, mix(top, low, 0.45)],
        [0.62, low],
        [1, low],
    ]);
    const sun: P = [front.x + front.w * r.in(0.3, 0.7), h * 0.45];
    const radius = front.w * 0.13 * scale;
    glow(s, ...sun, radius * 5.5, light, 0.55);
    disc(s, ...sun, radius, mix(light, "#ffffff", 0.25));
    birds(s, front.x + front.w * r.in(0.2, 0.8), h * 0.37, 7, 2.6, alpha(near, 0.65));

    const count = 6;
    for (let i = 0; i < count; i++) {
        const k = i / (count - 1);
        const base = h * lerp(0.6, 0.99, k ** 0.95);
        const tall = h * lerp(0.21, 0.13, k) * scale;
        const wide = lerp(70, 130, k) * scale;
        const line = profile(s, (x) => {
            const big = 1 - Math.abs(noise.at((x * 64) / wide + i * 131, i * 57.3) * 2 - 1);
            const small = noise.at((x * 64) / 22 + i * 71, 300 + i * 19) - 0.5;
            return base - tall * (big ** 1.5 + small * 0.16);
        });
        const color = mix(mix(far, low, 0.6 * (1 - k)), near, k ** 1.2);
        const g = c.createLinearGradient(0, base - tall, 0, base + h * 0.06);
        g.addColorStop(0, color);
        g.addColorStop(1, mix(color, low, 0.62 * (1 - k * 0.92)));
        ground(s, line, g);
        if (i < count - 2) continue;
        // Trees on the ones that are near.
        c.fillStyle = color;
        const size = lerp(0, 1, i - (count - 2)) * 9 + 7;
        for (let x = -3; x < s.w + 3; x += size * r.in(0.12, 0.42)) {
            const at = line[clamp(Math.round((x + 2) / 0.5), 0, line.length - 1)];
            const thick = noise.at(x * 1.4 + i * 90, 420);
            if (thick > 0.4) pine(c, r, x, at[1] + size * 0.12, size * r.in(0.6, 1.25) * (0.5 + thick * 0.7));
        }
    }
}

/** Tall trunks in the fog, and somebody among them. */
function forest(s: Scene) {
    const { c, w, h, cx, front, colors, r, noise, scale } = s;
    const [fog, deep, trunk, coat] = colors;
    sky(s, [
        [0, mix(fog, deep, 0.5)],
        [0.55, fog],
        [1, mix(fog, deep, 0.35)],
    ]);
    glow(s, cx, h * 0.56, front.w * 0.85, mix(fog, "#ffffff", 0.6), 0.9);
    const floor = h * 0.77;
    const layers = 5;
    for (let i = 0; i < layers; i++) {
        const k = i / (layers - 1);
        const color = mix(mix(fog, deep, 0.24 + k * 0.5), trunk, k ** 1.5);
        const thick = lerp(1.1, 11, k ** 1.7) * scale;
        const foot = lerp(floor, h * 1.03, k ** 1.6);
        const line = profile(s, (x) => foot + (noise.at(x * 1.1 + i * 99, i * 44) - 0.5) * lerp(5, 16, k));
        const soil = c.createLinearGradient(0, foot - 6, 0, h);
        soil.addColorStop(0, color);
        soil.addColorStop(1, mix(color, trunk, 0.25));
        ground(s, line, soil);
        c.fillStyle = color;
        // The near ones leave the middle free.
        const gap = k > 0.5 ? front.w * 0.27 : k > 0.2 ? front.w * 0.1 : 0;
        for (let x = r.in(0, thick * 3); x < w; x += thick * r.in(1.9, lerp(5.5, 8, k))) {
            if (Math.abs(x - cx) < gap + thick) continue;
            const wide = thick * r.in(0.5, 1.1);
            const lean = r.off(wide * 0.9);
            const root = foot + r.in(0, 5);
            c.beginPath();
            c.moveTo(x - wide * 0.95, root + 3);
            c.quadraticCurveTo(x - wide * 0.5, root - wide * 0.8, x - wide * 0.45 + lean * 0.4, root - h * 0.4);
            c.lineTo(x - wide * 0.3 + lean, -3);
            c.lineTo(x + wide * 0.3 + lean, -3);
            c.lineTo(x + wide * 0.45 + lean * 0.4, root - h * 0.4);
            c.quadraticCurveTo(x + wide * 0.5, root - wide * 0.8, x + wide * 0.95, root + 3);
            c.fill();
            // Bare branches, higher on the near ones.
            c.strokeStyle = color;
            c.lineCap = "round";
            for (let b = r.int(2, 5); b > 0; b--) {
                const y = r.in(0.02, 0.6) * root;
                const side = r.chance(0.5) ? 1 : -1;
                const long = wide * r.in(1.5, 4.2) + 3;
                const from = x + lean * (1 - y / root);
                c.lineWidth = wide * r.in(0.07, 0.17);
                c.beginPath();
                c.moveTo(from, y);
                c.quadraticCurveTo(from + side * long * 0.5, y - long * 0.12, from + side * long, y - long * r.in(0.4, 0.75));
                c.moveTo(from + side * long * 0.55, y - long * 0.2);
                c.lineTo(from + side * long * 0.8, y - long * 0.12);
                c.stroke();
            }
        }
        if (i < layers - 1) mist(s, foot - h * 0.34, foot + h * 0.12, fog, 0.4 * (1 - k * 0.8));
        if (i === 2) {
            const tall = front.h * 0.085 * scale;
            c.fillStyle = alpha(trunk, 0.2);
            c.beginPath();
            c.ellipse(cx, foot + 1.4, tall * 0.28, tall * 0.035, 0, 0, Math.PI * 2);
            c.fill();
            person(c, cx, foot + 1.5, tall, coat, mix(trunk, "#000000", 0.2));
        }
    }
}

/** From the top of a dune to its foot, or the other way round. */
function hill(c: CanvasRenderingContext2D, [x0, y0]: P, [x1, y1]: P) {
    const wide = x1 - x0;
    // Sharp on top, flat below.
    if (y0 < y1) c.bezierCurveTo(x0 + wide * 0.28, y0 + (y1 - y0) * 0.42, x0 + wide * 0.62, y1, x1, y1);
    else c.bezierCurveTo(x0 + wide * 0.45, y0, x0 + wide * 0.78, y1 + (y0 - y1) * 0.14, x1, y1);
}

/** Sand with its light and its shade, and a sun over it. */
function dunes(s: Scene) {
    const { c, w, h, front, cx, colors, r, scale } = s;
    const [top, low, sun, sand, shade] = colors;
    sky(s, [
        [0, top],
        [0.6, low],
        [1, low],
    ]);
    const radius = front.w * 0.2 * scale;
    const at: P = [cx + r.off(front.w * 0.14), h * 0.5];
    glow(s, ...at, radius * 3, sun, 0.4);
    const g = c.createLinearGradient(0, at[1] - radius, 0, at[1] + radius);
    g.addColorStop(0, sun);
    g.addColorStop(1, mix(sun, low, 0.55));
    disc(s, ...at, radius, g);

    const count = 6;
    for (let i = 0; i < count; i++) {
        const k = i / (count - 1);
        const base = h * lerp(0.64, 1.02, k ** 0.9);
        const tall = h * lerp(0.05, 0.17, k) * scale;
        const light = mix(mix(sand, low, 0.55 * (1 - k)), "#ffffff", 0.06);
        const dark = mix(mix(shade, low, 0.6 * (1 - k)), "#000000", k * 0.12);
        // Where each dune has its top and where it meets the next one.
        const marks: P[] = [];
        for (let x = -r.in(20, 90), high = r.chance(0.5); x < w + 120; high = !high) {
            marks.push([x, base - tall * (high ? r.in(0.62, 1.1) : r.in(0.02, 0.26))]);
            x += lerp(26, 74, k) * scale * (high ? r.in(0.6, 0.95) : r.in(0.95, 1.5));
        }
        const trace = () => {
            c.moveTo(...marks[0]);
            for (let n = 1; n < marks.length; n++) hill(c, marks[n - 1], marks[n]);
        };
        const g = c.createLinearGradient(0, base - tall, 0, base + tall * 0.7);
        g.addColorStop(0, light);
        g.addColorStop(1, mix(light, shade, 0.2 + k * 0.12));
        c.fillStyle = g;
        c.beginPath();
        trace();
        c.lineTo(w + 140, h + 4);
        c.lineTo(-100, h + 4);
        c.fill();
        // The side without sun: from the top, down to the right.
        for (let n = 1; n < marks.length; n++) {
            const [top, foot] = [marks[n - 1], marks[n]];
            if (top[1] > foot[1]) continue;
            const wide = foot[0] - top[0];
            const down = base + tall * 0.75 - top[1];
            const dim = c.createLinearGradient(0, top[1], 0, top[1] + down);
            dim.addColorStop(0, dark);
            dim.addColorStop(0.45, alpha(dark, 0.82));
            dim.addColorStop(1, alpha(dark, 0));
            c.fillStyle = dim;
            c.beginPath();
            c.moveTo(...top);
            hill(c, top, foot);
            c.bezierCurveTo(foot[0] + wide * 0.3, foot[1] + down * 0.2, foot[0] + wide * 0.5, top[1] + down * 0.8, foot[0] + wide * 0.5, top[1] + down);
            c.lineTo(top[0] - wide * 0.25, top[1] + down);
            c.bezierCurveTo(top[0] + wide * 0.5, top[1] + down * 0.72, top[0] - wide * 0.22, top[1] + down * 0.42, ...top);
            c.fill();
        }
    }
    // Somebody who crosses it, with a long shadow.
    const tall = front.h * 0.032 * scale;
    const foot: P = [front.x + front.w * r.in(0.3, 0.68), h * 0.885];
    const ink = mix(shade, "#000000", 0.6);
    c.save();
    c.translate(...foot);
    c.transform(1, 0, 2.6, -0.5, 0, 0);
    person(c, 0, 0, tall * 1.5, alpha(ink, 0.3), alpha(ink, 0.3));
    c.restore();
    person(c, ...foot, tall, ink, ink);
}

export const LAND: Art[] = [
    {
        id: "mountains",
        name: "Mountains in the mist",
        roles: ["Sky", "Horizon", "Sun", "Far away", "Near"],
        palettes: [
            ["#1f3347", "#e9b98a", "#ffe2b0", "#8a6f7c", "#16202c"],
            ["#0f2233", "#8fb3bd", "#f2f5e6", "#4f7683", "#0a1820"],
            ["#3a2352", "#f08a5d", "#ffd98a", "#8f4a6b", "#1d1230"],
            ["#e8e2d4", "#f7f2e6", "#d8654a", "#b9c0b2", "#2f4a45"],
        ],
        paint: mountains,
    },
    {
        id: "forest",
        name: "Into the woods",
        roles: ["Fog", "Shade", "Trunks", "Coat"],
        palettes: [
            ["#b9c9c4", "#3c5a58", "#0c1a1b", "#b3261e"],
            ["#d9cbb0", "#7a6244", "#1f150c", "#24425c"],
            ["#9fb4d1", "#34466e", "#0b1024", "#e0a43a"],
            ["#dcd6d8", "#85707c", "#261a24", "#7a1533"],
        ],
        paint: forest,
    },
    {
        id: "dunes",
        name: "Dunes",
        roles: ["Sky", "Horizon", "Sun", "Sand", "Shade"],
        palettes: [
            ["#c9d8d3", "#f6dcb4", "#e8703a", "#f0b878", "#a5502f"],
            ["#221c3d", "#c8586a", "#ffce85", "#e08a6b", "#4a1f47"],
            ["#0e2a3b", "#3f7f8c", "#f3ead0", "#6ba3a3", "#123443"],
            ["#f3ead9", "#f7efe0", "#c8473a", "#e6d4b4", "#8d7a5c"],
        ],
        paint: dunes,
    },
];
