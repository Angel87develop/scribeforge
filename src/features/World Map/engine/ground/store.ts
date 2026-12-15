/// Keeps the ground of a map in a picture. A PNG takes little room and loses
/// nothing as long as no pixel is transparent, so each one holds three planes
/// in its three colours: the land first and then the terrains in their order,
/// with the blocks one under another.

import { TERRAINS, Ground, CELL } from "./raster";

const PLANES = 1 + TERRAINS.length;
const BLOCKS = Math.ceil(PLANES / 3);

export async function groundToPng(ground: Ground): Promise<Blob> {
    const { w, h, land, paint } = ground;
    const image = new ImageData(w, h * BLOCKS);
    const data = image.data;
    const size = w * h;
    for (let block = 0; block < BLOCKS; block++)
        for (let i = 0; i < size; i++) {
            const at = (block * size + i) * 4;
            for (let c = 0; c < 3; c++) {
                const plane = block * 3 + c;
                const t = plane - 1;
                data[at + c] = plane === 0 ? land[i] : t < TERRAINS.length ? paint[t >> 2][i * 4 + (t & 3)] : 0;
            }
            data[at + 3] = 255;
        }
    const canvas = new OffscreenCanvas(w, h * BLOCKS);
    canvas.getContext("2d")!.putImageData(image, 0, 0);
    return canvas.convertToBlob({ type: "image/png" });
}

/** Puts a kept ground back. Files of a later version may have more planes. */
export async function pngToGround(png: Blob, width: number, height: number): Promise<Ground> {
    const ground = new Ground(width, height);
    const bitmap = await createImageBitmap(png, { premultiplyAlpha: "none", colorSpaceConversion: "none" });
    const { w, h, land, paint } = ground;
    if (bitmap.width !== w || bitmap.height < h) throw new Error(`The ground is ${bitmap.width} cells wide, not ${w} (${CELL} units each).`);
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    const c = canvas.getContext("2d", { willReadFrequently: true })!;
    c.drawImage(bitmap, 0, 0);
    const blocks = Math.min(BLOCKS, Math.floor(bitmap.height / h));
    const { data } = c.getImageData(0, 0, w, h * blocks);
    bitmap.close();
    const size = w * h;
    for (let block = 0; block < blocks; block++)
        for (let i = 0; i < size; i++) {
            const at = (block * size + i) * 4;
            for (let k = 0; k < 3; k++) {
                const t = block * 3 + k - 1;
                if (t < 0) land[i] = data[at + k];
                else if (t < TERRAINS.length) paint[t >> 2][i * 4 + (t & 3)] = data[at + k];
            }
        }
    ground.landChanged(ground.all);
    ground.paintChanged(ground.all);
    return ground;
}
