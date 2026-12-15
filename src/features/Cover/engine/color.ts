/// Colours, their mixes, and the three that shine.

export type Rgb = [number, number, number];

export function rgb(color: string): Rgb {
    const hex = color.replace("#", "");
    const full = hex.length === 3 ? [...hex].map((c) => c + c).join("") : hex;
    const n = parseInt(full.slice(0, 6), 16);
    return Number.isFinite(n) ? [(n >> 16) & 255, (n >> 8) & 255, n & 255] : [0, 0, 0];
}

const two = (v: number) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, "0");
export const hex = ([r, g, b]: Rgb) => `#${two(r)}${two(g)}${two(b)}`;

/** From `a` (0) to `b` (1). */
export function mix(a: string, b: string, k: number): string {
    const [x, y] = [rgb(a), rgb(b)];
    return hex([0, 1, 2].map((i) => x[i] + (y[i] - x[i]) * k) as Rgb);
}

export function alpha(color: string, a: number): string {
    const [r, g, b] = rgb(color);
    return `rgba(${r},${g},${b},${a})`;
}

/** How light it looks, from 0 to 1. */
export function lightness(color: string): number {
    const [r, g, b] = rgb(color);
    return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}

/** Metals: what a press would stamp. The colours go from side to side. */
export const FOILS: Record<string, { name: string; flat: string; stops: string[] }> = {
    gold: { name: "Gold", flat: "#c9a24b", stops: ["#8a6420", "#d9b45c", "#fbeeb8", "#c08f36", "#e9cb7c", "#9a7128", "#f3dd9a", "#b5852f"] },
    silver: { name: "Silver", flat: "#b9bec4", stops: ["#767c83", "#c9ced3", "#fafcfd", "#9aa1a8", "#dfe3e6", "#848b92", "#eff2f4", "#a3a9b0"] },
    copper: { name: "Copper", flat: "#b87350", stops: ["#73391f", "#c57f5a", "#f7d3bb", "#a35c3a", "#dfa17e", "#82452a", "#f0c0a3", "#9c5737"] },
};

export const isFoil = (color: string) => color in FOILS;
export const flat = (color: string) => FOILS[color]?.flat ?? color;

/** What a thing is painted with: a colour, or a metal that shines across its
 *  box (middle and size). */
export function paintOf(c: CanvasRenderingContext2D, color: string, x: number, y: number, w: number, h: number): string | CanvasGradient {
    const foil = FOILS[color];
    if (!foil) return color || "#000000";
    const long = Math.hypot(w, h) / 2;
    // The light comes from above, a little to the side.
    const a = -0.42;
    const g = c.createLinearGradient(x - Math.cos(a) * long, y - Math.sin(a) * long, x + Math.cos(a) * long, y + Math.sin(a) * long);
    foil.stops.forEach((stop, i) => g.addColorStop(i / (foil.stops.length - 1), stop));
    return g;
}
