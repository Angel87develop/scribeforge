/// The sea with its lighthouse, the city, the stars and an eclipse.

import { alpha, mix, rgb } from "../color";
import { lighthouse } from "./lighthouse";
import { birds, clamp, disc, dots, ease, glow, ground, lerp, mist, person, pine, profile, shape, sky, type Art, type P, type Scene } from "./scene";

function sea(s: Scene) {
    const { c, w, h, front, colors, r, noise, scale } = s;
    const [top, low, light, water, rock] = colors;
    const line = h * 0.69;
    sky(s, [
        [0, top],
        [0.45, mix(top, low, 0.55)],
        [0.69, low],
        [1, low],
    ]);
    const moon: P = [front.x + front.w * 0.27, h * 0.5];
    const radius = front.w * 0.062 * scale;
    glow(s, ...moon, radius * 8, light, 0.5);
    disc(s, ...moon, radius, mix(light, "#ffffff", 0.35));
    // Thin clouds.
    for (let i = 0; i < 16; i++) {
        const [x, y, long] = [r.in(0, w), r.in(0.42, 0.66) * h, r.in(18, 75)];
        c.fillStyle = alpha(mix(low, i % 3 ? top : light, 0.35), r.in(0.12, 0.35));
        c.beginPath();
        c.ellipse(x, y, long, r.in(0.35, 1.3), 0, 0, Math.PI * 2);
        c.fill();
    }
    const g = c.createLinearGradient(0, line, 0, h);
    g.addColorStop(0, mix(water, low, 0.45));
    g.addColorStop(0.22, water);
    g.addColorStop(1, mix(water, "#000000", 0.45));
    c.fillStyle = g;
    c.fillRect(0, line, w, h - line + 2);
    // The waves, bigger as they come near, and the light of the moon on them.
    for (let y = line + 0.35, step = 0.5; y < h + 2; y += step, step *= 1.085) {
        const k = (y - line) / (h - line);
        const wide = lerp(2.5, 24, k);
        for (let x = r.in(-wide, 0); x < w; x += wide * r.in(0.8, 2.6)) {
            const near = Math.abs(x + wide / 2 - moon[0]) / (radius * lerp(0.9, 4.6, k));
            const lit = near < 1 && r.chance(1.05 - near * 0.8);
            const dark = r.chance(0.5);
            c.fillStyle = lit ? alpha(light, lerp(0.95, 0.5, k) * (1 - near * 0.45)) : alpha(dark ? mix(water, "#000000", 0.5) : mix(water, low, 0.6), dark ? 0.25 : 0.2);
            c.beginPath();
            c.ellipse(x, y + r.off(step * 0.3), wide * r.in(0.35, 0.75) * (lit ? 0.6 : 1), step * r.in(0.16, 0.34), 0, 0, Math.PI * 2);
            c.fill();
        }
    }
    birds(s, front.x + front.w * 0.36, h * 0.43, 6, 2.2, alpha(rock, 0.55));
    // The cliff, which comes in from the right.
    const cliff = front.x + front.w * 0.5;
    const up = (x: number) => {
        const k = clamp((x - cliff) / (front.w * 0.27));
        return ease(k) * h * 0.17 + clamp((x - cliff - front.w * 0.3) / front.w) * h * 0.09;
    };
    const edge = profile(s, (x) => (x < cliff ? h * 1.1 : lerp(h * 0.86, h * 0.75, clamp((x - cliff) / 12)) - up(x) + (noise.at(x * 5, 80) - 0.5) * 7));
    const stone = c.createLinearGradient(cliff, h * 0.56, cliff + front.w * 0.4, h);
    stone.addColorStop(0, mix(rock, low, 0.26));
    stone.addColorStop(0.5, rock);
    stone.addColorStop(1, mix(rock, "#000000", 0.4));
    ground(s, edge, stone);
    const roofAt = (x: number) => edge[clamp(Math.round((x + 2) / 0.5), 0, edge.length - 1)][1];
    // Its cracks.
    c.lineCap = "round";
    for (let i = 0; i < 130; i++) {
        const x = cliff + r.in(2, front.w * 0.58);
        const roof = roofAt(x);
        const y = roof + r() ** 1.5 * (h - roof);
        const lit = r.chance(0.4);
        c.strokeStyle = alpha(lit ? mix(rock, low, 0.5) : "#000000", lit ? 0.26 : 0.3);
        c.lineWidth = r.in(0.15, 0.7);
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x + r.off(2) - 1, y + r.in(2, 8));
        c.lineTo(x + r.off(3) - 1.5, y + r.in(8, 15));
        c.stroke();
    }
    // Foam where the sea meets it.
    for (let i = 0; i < 90; i++) {
        const x = cliff - 5 + r() ** 1.6 * front.w * 0.24;
        c.fillStyle = alpha(mix(light, "#ffffff", 0.4), r.in(0.1, 0.4));
        c.beginPath();
        c.ellipse(x, h * 0.865 + (x - cliff) * 0.5 + r.off(2.2), r.in(0.7, 4), r.in(0.2, 0.7), 0, 0, Math.PI * 2);
        c.fill();
    }
    const x = front.x + front.w * 0.77;
    const foot = roofAt(x) + 1.2;
    lighthouse(s, x, foot, h * 0.27 * scale, mix(light, low, 0.35), mix(rock, "#000000", 0.35), light);
    // The house of the keeper.
    const [u, hx] = [h * 0.02 * scale, x + h * 0.052 * scale];
    const ink = mix(rock, "#000000", 0.35);
    shape(c, [[hx - u, foot + 2], [hx - u, foot - u], [hx + u * 1.6, foot - u], [hx + u * 1.6, foot + 2]], ink);
    shape(c, [[hx - u * 1.25, foot - u], [hx - u * 0.6, foot - u * 1.9], [hx + u * 1.2, foot - u * 1.9], [hx + u * 1.85, foot - u]], mix(ink, "#000000", 0.3));
    c.fillStyle = light;
    c.fillRect(hx - u * 0.5, foot - u * 0.75, u * 0.35, u * 0.45);
}

/** Roofs and lit windows. */
function city(s: Scene) {
    const { c, w, h, front, colors, r, scale } = s;
    const [top, low, far, near, lit] = colors;
    sky(s, [
        [0, top],
        [0.7, low],
        [1, low],
    ]);
    const moon: P = [front.x + front.w * r.in(0.25, 0.75), h * 0.42];
    glow(s, ...moon, front.w * 0.75, lit, 0.35);
    disc(s, ...moon, front.w * 0.15 * scale, mix(lit, "#ffffff", 0.45));
    const layers = 5;
    for (let i = 0; i < layers; i++) {
        const k = i / (layers - 1);
        const color = mix(mix(far, low, 0.5 * (1 - k)), near, k);
        const unit = lerp(0.8, 1.9, k) * scale;
        const base = lerp(0.6, 0.86, k) * h;
        for (let x = -r.in(0, 12); x < w; ) {
            const wide = unit * r.int(6, 14);
            const roof = base - h * r.in(-0.02, lerp(0.16, 0.2, k)) * (r.chance(0.16) ? 1.5 : 1);
            const g = c.createLinearGradient(0, roof, 0, h);
            g.addColorStop(0, color);
            g.addColorStop(1, mix(color, i < layers - 1 ? low : near, 0.4 * (1 - k)));
            c.fillStyle = g;
            c.fillRect(x, roof, wide + 0.15, h - roof + 2);
            onRoof(s, r.int(0, 6), x, roof, wide, unit, color);
            // Windows, from above to below; whole floors sleep.
            const columns = Math.floor(wide / unit / 1.6);
            const margin = (wide - columns * unit * 1.6 + unit * 0.7) / 2;
            for (let y = roof + unit * 1.6; y < h + 1; y += unit * 2.1) {
                const awake = r.in(0, 0.6) * lerp(0.6, 1, k);
                for (let n = 0; n < columns; n++) {
                    if (!r.chance(awake * 0.75)) continue;
                    c.fillStyle = alpha(r.chance(0.15) ? mix(lit, "#ffffff", 0.5) : lit, r.in(0.35, 1) * lerp(0.4, 0.95, k));
                    c.fillRect(x + margin + n * unit * 1.6, y, unit * 0.9, unit * 1.15);
                }
            }
            x += wide + (r.chance(0.25) ? unit * r.in(0.5, 3) : 0);
        }
        if (i < layers - 1) mist(s, base - h * 0.12, h, low, 0.36);
    }
}

/** What a building has on top. */
function onRoof({ c }: Scene, kind: number, x: number, roof: number, wide: number, unit: number, color: string) {
    c.fillStyle = color;
    if (kind === 0) {
        c.fillRect(x + wide * 0.18, roof - unit * 3, wide * 0.64, unit * 3.1);
        c.fillRect(x + wide * 0.48, roof - unit * 8, unit * 0.28, unit * 5.1);
    } else if (kind === 1) shape(c, [[x, roof + 0.1], [x + wide / 2, roof - wide * 0.42], [x + wide, roof + 0.1]], color);
    else if (kind === 2) {
        // A water tank on its legs.
        const [tx, tw] = [x + wide * 0.3, unit * 2.6];
        c.fillRect(tx, roof - unit * 4.2, tw, unit * 2.6);
        shape(c, [[tx - unit * 0.2, roof - unit * 4.1], [tx + tw / 2, roof - unit * 5.5], [tx + tw + unit * 0.2, roof - unit * 4.1]], color);
        for (const leg of [0.1, 0.5, 0.9]) c.fillRect(tx + tw * leg - unit * 0.1, roof - unit * 1.7, unit * 0.2, unit * 1.8);
    } else if (kind === 3) c.fillRect(x + wide * 0.6, roof - unit * 6, unit * 0.22, unit * 6.1);
    else if (kind === 4) c.fillRect(x + wide * 0.1, roof - unit * 1.2, wide * 0.3, unit * 1.3);
}

/** The Milky Way over a hill. */
function stars(s: Scene) {
    const { c, w, h, front, cx, colors, r, noise, scale } = s;
    const [deep, cloud, dust, star, hill] = colors;
    const [a, b, d] = [rgb(deep), rgb(cloud), rgb(dust)];
    // The way goes up to the right, over the front.
    const [dx, dy] = [Math.cos(-1.08), Math.sin(-1.08)];
    const size = 1 / scale;
    dots(
        s,
        (x, y, out) => {
            const off = (x - cx) * -dy + (y - h * 0.5) * dx;
            const bend = (noise.at(x * 0.5 * size, y * 0.5 * size) - 0.5) * 75;
            const band = Math.exp(-(((off + bend) / (front.w * 0.27)) ** 2));
            const wisp = noise.at(x * 1.5 * size + 100, y * 1.5 * size) * 0.75 + noise.at(x * 5 * size, y * 5 * size + 50) * 0.25;
            const lane = clamp((noise.at(x * 1.1 * size + 300, y * 1.1 * size + 200) - 0.5) * 3) * Math.exp(-(((off + bend) / (front.w * 0.1)) ** 2));
            const p = clamp(band * (0.25 + wisp * 0.95) - lane * 0.55);
            const q = clamp(band * 1.5 * (wisp - 0.46) * 2.1 - lane * 0.5);
            const dusk = clamp(y / h - 0.5) * 0.5;
            for (let i = 0; i < 3; i++) {
                const v = a[i] + (b[i] - a[i]) * Math.max(p * 0.85, dusk);
                out[i] = v + (d[i] - v) * q * 0.8;
            }
        },
        3,
    );
    const count = Math.round(w * h * 0.05);
    for (let i = 0; i < count; i++) {
        const [x, y] = [r.in(0, w), r.in(0, h)];
        const off = Math.abs((x - cx) * -dy + (y - h * 0.5) * dx) / front.w;
        if (off > 0.4 && r.chance(0.5)) continue;
        c.fillStyle = alpha(r.chance(0.18) ? mix(star, dust, 0.6) : star, r.in(0.25, 1));
        c.beginPath();
        c.arc(x, y, r() ** 7 * 0.45 + 0.07, 0, Math.PI * 2);
        c.fill();
    }
    for (let i = 0; i < 16; i++) {
        const [x, y, long] = [r.in(0, w), r.in(0, h * 0.8), r.in(1.2, 3.4)];
        glow(s, x, y, long, star, 0.8);
        c.fillStyle = star;
        for (const turn of [0, Math.PI / 2]) {
            c.beginPath();
            c.ellipse(x, y, long * 0.9, long * 0.045, turn, 0, Math.PI * 2);
            c.fill();
        }
    }
    const line = profile(s, (x) => h * 0.9 - Math.exp(-(((x - cx) / (front.w * 0.62)) ** 2)) * h * 0.055 + (noise.at(x * 1.2, 10) - 0.5) * 9);
    mist(s, h * 0.62, h, mix(cloud, dust, 0.35), 0.42);
    const g = c.createLinearGradient(0, h * 0.82, 0, h);
    g.addColorStop(0, mix(hill, cloud, 0.12));
    g.addColorStop(1, hill);
    ground(s, line, g);
    c.fillStyle = mix(hill, cloud, 0.08);
    for (let x = -3; x < w; x += r.in(0.8, 6)) {
        if (Math.abs(x - cx) < front.w * 0.25) continue;
        pine(c, r, x, line[clamp(Math.round((x + 2) / 0.5), 0, line.length - 1)][1] + 1.5, r.in(5, 17));
    }
    person(c, cx, line[Math.round((cx + 2) / 0.5)][1] + 0.4, front.h * 0.055, hill, hill);
}

/** A dark disc with the light around it. */
function eclipse(s: Scene) {
    const { c, w, h, cx, front, colors, noise, scale, r } = s;
    const [deep, halo, light] = colors;
    const radius = front.w * 0.31 * scale;
    const cy = h * 0.46;
    const [a, b, d] = [rgb(deep), rgb(halo), rgb(light)];
    dots(
        s,
        (x, y, out) => {
            const [dx, dy] = [x - cx, y - cy];
            const far = Math.hypot(dx, dy) / radius;
            const angle = Math.atan2(dy, dx);
            // Rays of the corona: longer at some angles. Its two ends meet.
            const ray = noise.at(Math.cos(angle) * 60 + 100, Math.sin(angle) * 60 + 100) * 0.7 + noise.at(Math.cos(angle) * 190 + 300, Math.sin(angle) * 190 + far * 6) * 0.3;
            const away = Math.max(0, far - 1);
            const soft = Math.exp(-away * (2.6 - ray * 1.5));
            const ring = Math.exp(-away * 15) + Math.exp(-away * 5) * ray * 0.55;
            for (let i = 0; i < 3; i++) {
                const v = a[i] + (b[i] - a[i]) * clamp(soft * (0.45 + ray * 0.5));
                out[i] = v + (d[i] - v) * clamp(ring);
            }
        },
        4,
    );
    for (let i = 0; i < w * h * 0.004; i++) {
        c.fillStyle = alpha(light, r.in(0.1, 0.7));
        c.beginPath();
        c.arc(r.in(0, w), r.in(0, h), r() ** 5 * 0.3 + 0.07, 0, Math.PI * 2);
        c.fill();
    }
    const g = c.createRadialGradient(cx, cy, radius * 0.4, cx, cy, radius);
    g.addColorStop(0, mix(deep, "#000000", 0.72));
    g.addColorStop(1, mix(deep, "#000000", 0.55));
    disc(s, cx, cy, radius, g);
    // The diamond of the ring.
    const at: P = [cx + Math.cos(-0.82) * radius, cy + Math.sin(-0.82) * radius];
    glow(s, ...at, radius * 0.55, light, 0.9);
    glow(s, ...at, radius * 0.13, "#ffffff", 1);
}

export const NIGHT: Art[] = [
    {
        id: "sea",
        name: "The lighthouse",
        roles: ["Sky", "Horizon", "Light", "Sea", "Rock"],
        palettes: [
            ["#0f1f3a", "#6f8fa8", "#ffeec2", "#16384f", "#1b2430"],
            ["#2b1d3f", "#e58a64", "#ffe3a6", "#4a3257", "#1c1322"],
            ["#0b2b30", "#7fb5a5", "#f6f3d0", "#0f4a4c", "#12292a"],
            ["#4d5b66", "#c9ced0", "#fff6df", "#5b7079", "#2a3238"],
        ],
        paint: sea,
    },
    {
        id: "city",
        name: "City at night",
        roles: ["Sky", "Horizon", "Far away", "Near", "Windows"],
        palettes: [
            ["#141a35", "#7a4b78", "#4a3a68", "#0c0f20", "#ffcf70"],
            ["#0c1c24", "#2f6c73", "#23515a", "#071216", "#f4e3a1"],
            ["#3b1220", "#d2543f", "#7a2433", "#19070d", "#ffd9a0"],
            ["#26282c", "#8f9297", "#55585e", "#121315", "#e8e4d4"],
        ],
        paint: city,
    },
    {
        id: "stars",
        name: "Night sky",
        roles: ["Night", "Clouds", "Dust", "Stars", "Ground"],
        palettes: [
            ["#070b1f", "#3a3f86", "#d99ac0", "#ffffff", "#04060f"],
            ["#04141c", "#1f6f7d", "#b8e6c9", "#f7fff2", "#020b0f"],
            ["#12061c", "#7a2f6d", "#ffb56b", "#fff4df", "#08020d"],
            ["#0a0d14", "#46505f", "#cfd6df", "#ffffff", "#040508"],
        ],
        paint: stars,
    },
    {
        id: "eclipse",
        name: "Eclipse",
        roles: ["Night", "Halo", "Light"],
        palettes: [
            ["#080a12", "#c2571f", "#ffe9bf"],
            ["#050b16", "#2c6fa6", "#e6f6ff"],
            ["#0d0510", "#93256e", "#ffd7e6"],
            ["#0a0a0a", "#6d6d6d", "#ffffff"],
        ],
        paint: eclipse,
    },
];
