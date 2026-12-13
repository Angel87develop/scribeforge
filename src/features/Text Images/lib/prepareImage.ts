/// Turns a file into a picture ready to be stored: its data URL and its size.
/// Pictures much larger than a page can show are made smaller first.

import { imageType, readFileAsDataUrl } from "../../Image Attachment/lib/imageFiles";

const MAX_BYTES = 8 * 1024 * 1024;
/** Longest side, in pixels. */
const MAX_SIDE = 4096;

export interface PreparedImage {
    dataUrl: string;
    width: number;
    height: number;
}

/** How each format that is stored as it is starts. Names can lie: a ".jpg"
 *  from the web is often something else. */
const SIGNATURES: [type: string, start: string][] = [
    ["image/png", "\x89PNG"],
    ["image/jpeg", "\xff\xd8\xff"],
    ["image/gif", "GIF8"],
    ["image/bmp", "BM"],
];

/** The real format of a file, or null when it has to be converted. */
async function storedType(file: File, type: string): Promise<string | null> {
    if (type === "image/svg+xml") return type;
    const start = String.fromCharCode(...new Uint8Array(await file.slice(0, 12).arrayBuffer()));
    if (start.startsWith("RIFF") && start.endsWith("WEBP")) return "image/webp";
    return SIGNATURES.find(([, bytes]) => start.startsWith(bytes))?.[0] ?? null;
}

/** Rejects when the file is not a picture that can be shown. */
export async function prepareImage(file: File): Promise<PreparedImage> {
    const claimed = imageType(file);
    if (!claimed) throw new Error("not an image");
    const type = await storedType(file, claimed);
    const blob = new Blob([file], { type: type ?? claimed });
    const url = URL.createObjectURL(blob);
    try {
        const image = new Image();
        image.src = url;
        await image.decode();
        const { naturalWidth: width, naturalHeight: height } = image;
        if (!width || !height) throw new Error("no size");

        const side = type === "image/svg+xml" ? 0 : Math.max(width, height);
        if (type && blob.size <= MAX_BYTES && side <= MAX_SIDE) {
            return { dataUrl: await readFileAsDataUrl(blob), width, height };
        }
        return converted(image, Math.min(1, MAX_SIDE / Math.max(width, height)));
    } finally {
        URL.revokeObjectURL(url);
    }
}

function converted(image: HTMLImageElement, scale: number): PreparedImage {
    const canvas = document.createElement("canvas");
    const width = (canvas.width = Math.max(1, Math.round(image.naturalWidth * scale)));
    const height = (canvas.height = Math.max(1, Math.round(image.naturalHeight * scale)));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("no canvas");
    context.imageSmoothingQuality = "high";
    context.drawImage(image, 0, 0, width, height);
    return { dataUrl: canvas.toDataURL("image/webp", 0.9), width, height };
}
