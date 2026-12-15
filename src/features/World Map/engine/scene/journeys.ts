/// The travels of the characters, drawn over the map.

import type { Journey, Stop } from "../../lib/model";
import { smooth, type P } from "../pen";
import type { Theme } from "../themes";
import { along } from "./lines";
import { plainText } from "./text";

const ways = new WeakMap<Stop, { from: Stop; way: P[] }>();

/** The road to a stop from the one before. */
export function legWay(from: Stop, to: Stop): P[] {
    const had = ways.get(to);
    if (had?.from === from) return had.way;
    const points: P[] = [[from.x, from.y], ...to.way, [to.x, to.y]];
    const way = points.length > 2 ? smooth(points, false, 8) : points;
    ways.set(to, { from, way });
    return way;
}

export interface Traveller {
    x: number;
    y: number;
    name: string;
    color: string;
    picture: ImageBitmap | null;
}

export function drawJourney(c: CanvasRenderingContext2D, journey: Journey, theme: Theme, u: number, faded: boolean) {
    const { stops, color } = journey;
    c.save();
    if (faded) c.globalAlpha *= 0.3;
    c.lineCap = c.lineJoin = "round";
    for (let i = 1; i < stops.length; i++) {
        const way = legWay(stops[i - 1], stops[i]);
        const trace = () => {
            c.beginPath();
            way.forEach(([x, y], k) => (k ? c.lineTo(x, y) : c.moveTo(x, y)));
        };
        c.strokeStyle = theme.halo;
        c.globalAlpha *= 0.75;
        c.lineWidth = u * 1.5;
        trace();
        c.stroke();
        c.globalAlpha /= 0.75;
        c.strokeStyle = color;
        c.lineWidth = u * 0.7;
        c.setLineDash([u * 1.9, u * 1.5]);
        trace();
        c.stroke();
        c.setLineDash([]);
        c.fillStyle = color;
        for (const { x, y, a } of along(way, u * 26, u * 14)) {
            c.save();
            c.translate(x, y);
            c.rotate(a);
            c.beginPath();
            c.moveTo(u * 1.9, 0);
            c.lineTo(-u * 1.1, -u * 1.5);
            c.lineTo(-u * 0.4, 0);
            c.lineTo(-u * 1.1, u * 1.5);
            c.closePath();
            c.lineWidth = u * 0.7;
            c.strokeStyle = theme.halo;
            c.stroke();
            c.fill();
            c.restore();
        }
    }
    stops.forEach((stop, i) => {
        c.beginPath();
        c.arc(stop.x, stop.y, u * 1.75, 0, 7);
        c.fillStyle = color;
        c.fill();
        c.lineWidth = u * 0.45;
        c.strokeStyle = theme.halo;
        c.stroke();
        plainText(c, String(i + 1), stop.x, stop.y + u * 0.72, { size: u * 2.1, font: "'Segoe UI', system-ui, sans-serif", color: "#ffffff", halo: null, bold: true });
    });
    c.restore();
}

/** The ones that would cover each other. */
function sideBySide(list: readonly Traveller[], r: number): Traveller[] {
    const groups: Traveller[][] = [];
    for (const one of list) {
        const group = groups.find(([first]) => Math.hypot(first.x - one.x, first.y - one.y) < r);
        if (group) group.push(one);
        else groups.push([one]);
    }
    return groups.flatMap((group) => group.map((one, i) => ({ ...one, x: one.x + (i - (group.length - 1) / 2) * r * 2.5 })));
}

/** Where someone is at a moment: a coin with their face. */
export function drawTravellers(c: CanvasRenderingContext2D, list: readonly Traveller[], theme: Theme, u: number, pixel: number) {
    // Never too small to be recognised on the screen.
    const r = Math.max(u * 3, 15 * pixel);
    sideBySide(list, r).forEach(({ x, y, name, color, picture }) => {
        c.save();
        c.translate(x, y - r * 1.9);
        c.beginPath();
        c.moveTo(-r * 0.5, r * 0.8);
        c.lineTo(0, r * 1.8);
        c.lineTo(r * 0.5, r * 0.8);
        c.fillStyle = color;
        c.fill();
        c.beginPath();
        c.arc(0, 0, r * 1.14, 0, 7);
        c.fill();
        c.beginPath();
        c.arc(0, 0, r * 0.94, 0, 7);
        c.fillStyle = theme.halo;
        c.fill();
        c.save();
        c.clip();
        if (picture) {
            const k = (r * 1.9) / Math.min(picture.width, picture.height);
            c.drawImage(picture, (-picture.width * k) / 2, (-picture.height * k) / 2, picture.width * k, picture.height * k);
        } else {
            plainText(c, [...name.trim()][0]?.toLocaleUpperCase() ?? "?", 0, r * 0.42, { size: r * 1.15, font: theme.font, color, halo: null, bold: true });
        }
        c.restore();
        plainText(c, name, 0, -r * 1.4, { size: r * 0.78, font: theme.font, color: theme.ink, halo: theme.halo, bold: true });
        c.restore();
    });
}
