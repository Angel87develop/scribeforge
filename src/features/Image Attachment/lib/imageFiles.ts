/// Pure helpers for image attachments: which files count as images, and the
/// size an image is drawn at in the panel.

import type { ImageAttachmentDto } from "../../../shared/ipc";

/** Whether images are fitted to the panel ("1", the default) or keep their own size. */
export const FIT_KEY = "sf.images.fit";
/** Fitted images are never enlarged beyond this multiple of their real size. */
export const MAX_UPSCALE = 2;
/** Room kept under a fitted image for its name and size lines. */
export const ITEM_CHROME = 64;

export type Size = { w: number; h: number };

const EXTENSION_TYPES: Record<string, string> = {
    png: "image/png",
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    gif: "image/gif",
    webp: "image/webp",
    bmp: "image/bmp",
    svg: "image/svg+xml",
};

/// The image type of a file, from its type or else its extension; null when
/// it is not an image.
export function imageType(file: File): string | null {
    if (file.type.startsWith("image/")) return file.type;
    if (file.type) return null;
    const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
    return EXTENSION_TYPES[ext] ?? null;
}

/// Size an image is drawn at. Fitted: as wide as the panel and no taller
/// than the visible panel, at most MAX_UPSCALE times its real size. Not
/// fitted: its own size, shrunk to the panel width when the panel is narrower.
export function shownSize(att: ImageAttachmentDto, natural: Size | undefined, room: Size, fit: boolean): Size {
    const own = { w: att.display_width, h: att.display_height };
    if (!room.w) return own;
    if (fit && natural && natural.w && natural.h) {
        const scale = Math.min(room.w / natural.w, room.h / natural.h, MAX_UPSCALE);
        return { w: Math.round(natural.w * scale), h: Math.round(natural.h * scale) };
    }
    if (own.w > room.w) {
        return { w: Math.floor(room.w), h: Math.round((own.h * room.w) / own.w) };
    }
    return own;
}

export function readFileAsDataUrl(file: Blob): Promise<string> {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(file);
    });
}
