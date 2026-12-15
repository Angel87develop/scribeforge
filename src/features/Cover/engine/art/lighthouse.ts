/// A lighthouse, with its light on.

import { alpha, mix } from "../color";
import { glow, lerp, shape, type P, type Scene } from "./scene";

export function lighthouse(s: Scene, x: number, foot: number, tall: number, stone: string, dark: string, light: string) {
    const { c, front } = s;
    const [low, high] = [tall * 0.105, tall * 0.066];
    const lamp: P = [x, foot - tall * 0.885];
    // The light, to both sides.
    c.save();
    c.globalCompositeOperation = "screen";
    for (const [angle, long, strong] of [
        [Math.PI + 0.1, front.w * 1.15, 0.75],
        [-0.16, front.w * 0.8, 0.4],
    ]) {
        const g = c.createRadialGradient(...lamp, 0, ...lamp, long);
        for (let i = 0; i <= 6; i++) g.addColorStop(i / 6, alpha(light, strong * (1 - i / 6) ** 1.6));
        c.fillStyle = g;
        for (const spread of [0.15, 0.1, 0.05]) {
            c.globalAlpha = 0.5;
            c.beginPath();
            c.moveTo(...lamp);
            c.lineTo(lamp[0] + Math.cos(angle - spread) * long, lamp[1] + Math.sin(angle - spread) * long);
            c.lineTo(lamp[0] + Math.cos(angle + spread) * long, lamp[1] + Math.sin(angle + spread) * long);
            c.fill();
        }
    }
    c.restore();
    // The tower: lit on its left.
    const side = c.createLinearGradient(x - low, 0, x + low, 0);
    side.addColorStop(0, mix(stone, "#ffffff", 0.12));
    side.addColorStop(0.45, stone);
    side.addColorStop(1, mix(stone, dark, 0.75));
    const top = foot - tall * 0.8;
    shape(c, [[x - low, foot + 2], [x - high, top], [x + high, top], [x + low, foot + 2]], side);
    // Two dark bands.
    const half = (k: number) => lerp(low, high, k / 0.8);
    for (const [a, b] of [
        [0.2, 0.36],
        [0.52, 0.66],
    ]) {
        const band = c.createLinearGradient(x - low, 0, x + low, 0);
        band.addColorStop(0, mix(dark, stone, 0.25));
        band.addColorStop(1, dark);
        shape(c, [[x - half(a), foot - tall * a], [x - half(b), foot - tall * b], [x + half(b), foot - tall * b], [x + half(a), foot - tall * a]], band);
    }
    c.fillStyle = dark;
    for (const k of [0.1, 0.44, 0.73]) c.fillRect(x - tall * 0.008, foot - tall * (k + 0.03), tall * 0.016, tall * 0.035);
    // The balcony, the glass and the roof.
    c.fillRect(x - high * 1.5, top - tall * 0.014, high * 3, tall * 0.018);
    c.lineWidth = tall * 0.004;
    c.strokeStyle = dark;
    c.strokeRect(x - high * 1.4, top - tall * 0.05, high * 2.8, tall * 0.036);
    for (let i = -2; i <= 2; i++) c.fillRect(x + i * high * 0.68 - tall * 0.002, top - tall * 0.05, tall * 0.004, tall * 0.04);
    c.fillStyle = mix(light, "#ffffff", 0.5);
    c.fillRect(x - high * 0.68, top - tall * 0.13, high * 1.36, tall * 0.1);
    c.fillStyle = dark;
    for (const i of [-1, -0.33, 0.33, 1]) c.fillRect(x + i * high * 0.66 - tall * 0.003, top - tall * 0.13, tall * 0.006, tall * 0.115);
    c.beginPath();
    c.moveTo(x - high * 0.95, top - tall * 0.125);
    c.quadraticCurveTo(x - high * 0.6, top - tall * 0.185, x, top - tall * 0.195);
    c.quadraticCurveTo(x + high * 0.6, top - tall * 0.185, x + high * 0.95, top - tall * 0.125);
    c.fill();
    c.fillRect(x - tall * 0.003, top - tall * 0.235, tall * 0.006, tall * 0.05);
    glow(s, ...lamp, tall * 0.34, light, 0.95);
}
