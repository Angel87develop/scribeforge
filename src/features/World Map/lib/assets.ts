/// Pictures kept in the project, between their bytes and what is drawn.

import { api } from "../../../shared/ipc";
import { loadImage, scaleDown } from "../../../shared/images/scaleImage";

export function dataUrlToBlob(url: string): Blob {
    const comma = url.indexOf(",");
    const type = url.slice(5, url.indexOf(";"));
    const text = atob(url.slice(comma + 1));
    const bytes = new Uint8Array(text.length);
    for (let i = 0; i < text.length; i++) bytes[i] = text.charCodeAt(i);
    return new Blob([bytes], { type });
}

export function blobToDataUrl(blob: Blob): Promise<string> {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(blob);
    });
}

export const readAsset = async (id: string): Promise<Blob> => dataUrlToBlob(await api.getTextImage(id));

/** A kept picture, ready to be drawn. Drawings with lines (SVG) are given a
 *  size that is enough for a map. */
export async function readBitmap(id: string): Promise<ImageBitmap> {
    return toBitmap(await api.getTextImage(id));
}
export async function toBitmap(dataUrl: string): Promise<ImageBitmap> {
    const image = await loadImage(dataUrl);
    if (!dataUrl.startsWith("data:image/svg")) return createImageBitmap(image);
    const k = 1024 / Math.max(image.naturalWidth || 300, image.naturalHeight || 300);
    return createImageBitmap(image, { resizeWidth: Math.round((image.naturalWidth || 300) * k), resizeHeight: Math.round((image.naturalHeight || 300) * k) });
}

const MAX_BYTES = 9_500_000;

/** A picture chosen by the user, as it will be kept: as it is when it is not
 *  too big. */
export async function readPicture(file: File, side: number): Promise<{ url: string; width: number; height: number }> {
    if (!file.type.startsWith("image/")) throw new Error("Not a picture");
    let url = await blobToDataUrl(file);
    let image = await loadImage(url);
    const big = Math.max(image.naturalWidth, image.naturalHeight) > side || file.size > MAX_BYTES;
    if (big && file.type !== "image/svg+xml") {
        url = await scaleDown(file, side, "image/webp");
        if (url.length > MAX_BYTES * 1.33) url = await scaleDown(file, side, "image/jpeg");
        image = await loadImage(url);
    }
    return { url, width: image.naturalWidth || 1024, height: image.naturalHeight || 1024 };
}

/** Asks for pictures with the dialog of the system. */
export function pickPictures(many: boolean): Promise<File[]> {
    return new Promise((resolve) => {
        const input = document.createElement("input");
        input.type = "file";
        input.accept = "image/png,image/jpeg,image/webp,image/svg+xml,image/gif,image/bmp";
        input.multiple = many;
        input.onchange = () => resolve([...(input.files ?? [])]);
        input.oncancel = () => resolve([]);
        input.click();
    });
}
