/// Pictures of characters and places: loading the stored image and placing it inside a circle.

import type { CSSProperties } from "react";
import { api, type PortraitView } from "../../../shared/ipc";
import { loadImage } from "../../../shared/images/scaleImage";

export interface PortraitImage {
    url: string;
    /** Width divided by height. */
    aspect: number;
}

export const CENTERED: PortraitView = { x: 0.5, y: 0.5, zoom: 1 };
/** The same limit as `PortraitView::MAX_ZOOM` in the backend. */
export const MAX_ZOOM = 5;
/** Longest side of a stored portrait: sharp at full zoom, light to save. */
export const PORTRAIT_SIDE = 1400;

// A portrait id always means the same image (a new one gets a new id).
const cache = new Map<string, Promise<PortraitImage>>();

export function loadPortrait(id: string): Promise<PortraitImage> {
    let image = cache.get(id);
    if (!image) {
        image = api.getCharacterPortrait(id).then(portraitImage);
        image.catch(() => cache.delete(id));
        cache.set(id, image);
    }
    return image;
}

export async function portraitImage(url: string): Promise<PortraitImage> {
    const img = await loadImage(url);
    return { url, aspect: img.naturalWidth / img.naturalHeight || 1 };
}

/** The letter shown in the circle of a character without a picture. */
export function initialOf(name: string): string {
    const letter = [...name].find((c) => /[\p{L}\p{N}]/u.test(c));
    return (letter ?? "?").toLocaleUpperCase();
}

/** Size of the image relative to the circle's diameter. */
export function relativeSize(aspect: number, zoom: number) {
    return { w: Math.max(1, aspect) * zoom, h: Math.max(1, 1 / aspect) * zoom };
}

/** Keep the circle inside the image. */
export function clampView(aspect: number, view: PortraitView): PortraitView {
    const zoom = Math.min(MAX_ZOOM, Math.max(1, view.zoom));
    const { w, h } = relativeSize(aspect, zoom);
    const within = (v: number, size: number) => Math.min(1 - 0.5 / size, Math.max(0.5 / size, v));
    return { x: within(view.x, w), y: within(view.y, h), zoom };
}

/** Place the image in a positioned box as wide and tall as the circle. */
export function portraitStyle(aspect: number, view: PortraitView): CSSProperties {
    const { x, y, zoom } = clampView(aspect, view);
    const { w, h } = relativeSize(aspect, zoom);
    return {
        width: `${w * 100}%`,
        height: `${h * 100}%`,
        left: `${(0.5 - x * w) * 100}%`,
        top: `${(0.5 - y * h) * 100}%`,
    };
}
