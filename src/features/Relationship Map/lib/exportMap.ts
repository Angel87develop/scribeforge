/// The whole map as a PNG: a copy of what is on screen is drawn by the
/// browser itself inside an SVG, with the styles of the page.

import type { Box } from "./geometry";

/** Pixels per pixel of the map, and the most a picture can have. */
const SCALE = 2;
const MOST_PIXELS = 48_000_000;
const MOST_SIDE = 12_000;

/** Every rule the page uses, as text. */
function pageStyles(): string {
    const rules: string[] = [];
    for (const sheet of document.styleSheets) {
        try {
            for (const rule of sheet.cssRules) rules.push(rule.cssText);
        } catch {
            // A sheet from elsewhere cannot be read.
        }
    }
    return rules.join("\n");
}

/** `world` is the element that holds everything; `area` is the part of it to
 *  draw. Returns a data URL. */
export async function drawMap(world: HTMLElement, area: Box, background: string): Promise<string> {
    const w = Math.ceil(area.w);
    const h = Math.ceil(area.h);
    const scale = Math.min(SCALE, MOST_SIDE / Math.max(w, h), Math.sqrt(MOST_PIXELS / (w * h)));

    const root = document.createElement("div");
    const { documentElement: page } = document;
    root.className = "rm-root rm-export";
    root.setAttribute("style", page.style.cssText);
    if (page.dataset.theme) root.dataset.theme = page.dataset.theme;
    root.style.width = `${w}px`;
    root.style.height = `${h}px`;

    const ground = document.createElement("div");
    ground.className = "rm-canvas rm-ground";
    ground.dataset.ground = background;
    const copy = world.cloneNode(true) as HTMLElement;
    copy.style.transform = `translate(${-area.x}px, ${-area.y}px)`;
    for (const el of copy.querySelectorAll(".selected, .dim, .target")) el.classList.remove("selected", "dim", "target");
    for (const el of copy.querySelectorAll(".rm-join, .rm-size, .rm-marquee")) el.remove();
    ground.append(copy);
    const style = document.createElement("style");
    style.textContent = pageStyles();
    root.append(style, ground);

    const html = new XMLSerializer().serializeToString(root);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><foreignObject width="100%" height="100%">${html}</foreignObject></svg>`;
    const image = new Image();
    image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
    await image.decode();

    const canvas = document.createElement("canvas");
    canvas.width = Math.round(w * scale);
    canvas.height = Math.round(h * scale);
    const context = canvas.getContext("2d");
    if (!context) throw new Error("no canvas");
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/png");
}
