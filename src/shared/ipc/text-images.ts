/// Pictures in the text of a document.
///
/// Mirrors `src-tauri/src/project/text_image.rs` and
/// `src-tauri/src/commands/text_images.rs`.

import { invoke } from "@tauri-apps/api/core";

/** How a picture that is a block of its own sits with the text around it. */
export type ImageLayout = "line" | "wrap" | "behind" | "front" | "page";
export type ImageAlign = "left" | "center" | "right";

export interface TextImage {
    /** Id of the bytes. */
    id: string;
    /** Width of the picture divided by its height. */
    ratio: number;
    /** Width it is shown at, as a fraction of the width of the text. */
    width: number;
    /** From 0 (invisible) to 1, the default. */
    opacity?: number;
    /** "line" by default. Pictures inside a sentence have none. */
    layout?: ImageLayout;
    /** Side of the text it is at, for "line" and "wrap"; "center" by default. */
    align?: ImageAlign;
    /** For "behind" and "front": how far its top left corner is from the start
     *  of the next block, as a fraction of the width of the text. */
    x?: number;
    y?: number;
    /** For "page": show the whole picture instead of filling the page. */
    whole?: boolean;
}

export const textImageApi = {
    /** Store a picture, as a data URL, and return its id. */
    addTextImage: (dataUrl: string): Promise<string> => invoke("add_text_image", { dataUrl }),
    /** A picture as a data URL. */
    getTextImage: (id: string): Promise<string> => invoke("get_text_image", { id }),
};
