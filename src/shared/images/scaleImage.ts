/// Reading picked images and re-encoding them at a sensible size before they
/// are stored.

export function loadImage(src: string): Promise<HTMLImageElement> {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error("The image could not be read."));
        img.src = src;
    });
}

/// Re-encode an image no larger than `maxSide` on its longest side, as a data
/// URL. JPEG loses transparency; WebP keeps it (WebViews that cannot write
/// WebP produce a PNG instead).
export async function scaleDown(file: Blob, maxSide: number, type: "image/jpeg" | "image/webp"): Promise<string> {
    const src = URL.createObjectURL(file);
    try {
        const img = await loadImage(src);
        const w = img.naturalWidth;
        const h = img.naturalHeight;
        if (!w || !h) throw new Error("The image has no size.");
        const scale = Math.min(1, maxSide / Math.max(w, h));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(w * scale);
        canvas.height = Math.round(h * scale);
        const ctx = canvas.getContext("2d");
        if (!ctx) throw new Error("The image could not be read.");
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        return canvas.toDataURL(type, 0.9);
    } finally {
        URL.revokeObjectURL(src);
    }
}
