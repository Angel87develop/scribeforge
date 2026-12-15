/// The book as an object: its three faces, and a picture of it standing on a
/// table, to show it around.

import { drawCover, type PaintInfo } from "../engine/paint";
import type { Cover, Panel } from "./model";
import type { Sheet } from "./sheet";

/** The faces that are seen from outside, at `k` pixels per millimetre. */
export function facesOf(cover: Cover, sheet: Sheet, info: Pick<PaintInfo, "book" | "pictures">, k: number): Record<"front" | "spine" | "back", HTMLCanvasElement> {
    const whole = drawCover(cover, sheet, { ...info, k, hints: false });
    const cut = (panel: Panel) => {
        const box = sheet.panels[panel]!;
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(box.w * k));
        canvas.height = Math.round(box.h * k);
        canvas.getContext("2d")!.drawImage(whole, box.x * k, box.y * k, box.w * k, box.h * k, 0, 0, canvas.width, canvas.height);
        return canvas;
    };
    return { front: cut("front"), spine: cut("spine"), back: cut("back") };
}

/** How far the eye is, in widths of the book. */
const FAR = 5.2;

/** The book standing, turned `degrees` to show its spine: a PNG with nothing
 *  behind but its shadow. */
export function standingBook(cover: Cover, sheet: Sheet, info: Pick<PaintInfo, "book" | "pictures">, degrees: number, height = 1800): HTMLCanvasElement {
    const { w, h } = sheet.page;
    const thick = Math.max(sheet.spine, 1.5);
    const k = height / h;
    const faces = facesOf(cover, sheet, info, k * 1.1);
    const a = (Math.min(62, Math.max(12, Math.abs(degrees))) * Math.PI) / 180;
    const far = w * FAR;
    const [cos, sin] = [Math.cos(a), Math.sin(a)];
    // The edge between the spine and the front is the closest one. From it,
    // the front goes to the right and the spine to the left.
    const see = (x: number, z: number): [x: number, size: number] => {
        const size = far / (far + z);
        return [x * size, size];
    };
    const [right] = see(w * cos, w * sin);
    const [left] = see(-thick * sin, thick * cos);
    const around = h * 0.13;
    const canvas = document.createElement("canvas");
    canvas.width = Math.round((right - left + around * 2) * k);
    canvas.height = Math.round((h + around * 1.8) * k);
    const c = canvas.getContext("2d")!;
    const x0 = (around - left) * k;
    const y0 = (around * 0.6 + h / 2) * k;

    // Its shadow on the table.
    c.save();
    c.filter = `blur(${Math.round(h * 0.028 * k)}px)`;
    c.fillStyle = "rgba(18,12,6,0.5)";
    c.beginPath();
    const floor = (size: number) => y0 + (h / 2) * size * k;
    c.moveTo(x0, floor(1) + h * 0.012 * k);
    c.lineTo(x0 + right * k, floor(see(0, w * sin)[1]));
    c.lineTo(x0 + (right + h * 0.06) * k, floor(0.93));
    c.lineTo(x0 + left * k, floor(0.95));
    c.fill();
    c.restore();

    // In strips: each one is as far as its place on the face.
    const face = (picture: HTMLCanvasElement, wide: number, at: (u: number) => [number, number], shade: (u: number) => string) => {
        const [from] = see(...at(0));
        const [to] = see(...at(1));
        const [lo, hi] = [Math.floor(Math.min(from, to) * k), Math.ceil(Math.max(from, to) * k)];
        const [ax, az] = at(0);
        const [bx, bz] = at(1);
        for (let px = lo; px < hi; px++) {
            // The place on the face that is seen through this column.
            const s = (px + 0.5) / k;
            const u = (s * (far + az) - far * ax) / (far * (bx - ax) - s * (bz - az));
            if (u < 0 || u > 1) continue;
            const size = see(...at(u))[1];
            const tall = h * size * k;
            c.drawImage(picture, Math.min(picture.width - 1, u * picture.width), 0, Math.max(1, picture.width / (wide * k)), picture.height, x0 + px, y0 - tall / 2, 1, tall);
            c.fillStyle = shade(u);
            c.fillRect(x0 + px, y0 - tall / 2, 1, tall);
        }
    };
    face(
        faces.front,
        w,
        (u) => [u * w * cos, u * w * sin],
        (u) => (u < 0.045 ? `rgba(0,0,0,${0.2 * Math.abs(Math.sin((u / 0.045) * Math.PI))})` : `rgba(255,255,255,${0.09 * (1 - u)})`),
    );
    // The spine goes from the back to the edge that is closest.
    face(
        faces.spine,
        thick,
        (u) => [-(1 - u) * thick * sin, (1 - u) * thick * cos],
        (u) => `rgba(0,0,0,${0.2 + 0.2 * (1 - u)})`,
    );
    return canvas;
}
