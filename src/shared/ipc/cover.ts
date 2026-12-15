/// The cover of the book: the front, the spine, the back and the flaps.
///
/// Mirrors `src-tauri/src/cover/` and `src-tauri/src/commands/cover.rs`.
/// Everything is in millimetres, from the middle of the panel where it is.

import { invoke } from "@tauri-apps/api/core";

export type Panel = "front" | "spine" | "back" | "flapFront" | "flapBack";

/** A picture that fills its box. */
export interface CoverPicture {
    asset: string;
    /** How much bigger than what is needed to fill, from 1. */
    zoom: number;
    /** What part is seen, from -1 to 1. */
    dx: number;
    dy: number;
    /** With its colours, in grey, or with the first two of the cover. */
    tone?: "" | "gray" | "two";
    /** How much of the first colour is over it, from 0 to 1. */
    shade?: number;
}

interface ItemBase {
    id: string;
    panel: Panel;
    x: number;
    y: number;
    w: number;
    h: number;
    /** In degrees. */
    turn?: number;
    opacity?: number;
    /** A colour, or `gold`, `silver` or `copper`. */
    color: string;
    locked?: boolean;
    /** Added by the user: it stays when another design is chosen. */
    own?: boolean;
}

export interface CoverText {
    text: string;
    /** What it says, for another design to take it. An empty title or author
     *  is the one of the book; any other is not printed until it is written. */
    field?: string;
    font: string;
    /** In points; the biggest one when it shrinks to its box. */
    size: number;
    bold?: boolean;
    italic?: boolean;
    caps?: boolean;
    align: "left" | "center" | "right" | "justify";
    valign: "top" | "middle" | "bottom";
    /** Between lines, in sizes. */
    leading: number;
    /** Between letters, in hundredths of the size. */
    spacing: number;
    /** Smaller if it does not fit, each line as wide as the box, or always
     *  its size. */
    fit: "fit" | "fill" | "fixed";
    shadow?: number;
}

export interface CoverShape {
    /** `box`, `round`, `line`, `frame`, `double`, `corners`, or
     *  `ornament:<id>` for a drawing of the scene breaks. */
    shape: string;
    /** Width of the line; none for a full shape. */
    line?: number;
    radius?: number;
}

export type TextItem = ItemBase & { kind: "text" } & CoverText;
export type PictureItem = ItemBase & { kind: "picture" } & CoverPicture;
export type ShapeItem = ItemBase & { kind: "shape" } & CoverShape;
export type BarcodeItem = ItemBase & { kind: "barcode"; isbn: string };
export type CoverItem = TextItem | PictureItem | ShapeItem | BarcodeItem;

export interface CoverGround {
    /** A drawing of the app; empty for a plain colour. */
    art: string;
    colors: string[];
    /** Decides the shapes of the drawing. */
    seed: number;
    /** The size of its shapes, around 1. */
    scale: number;
    /** How much paper grain it has, from 0 to 1. */
    grain: number;
    /** The drawing is only on the front; the rest has the first colour. */
    frontOnly?: boolean;
    picture?: CoverPicture;
}

export interface Cover {
    /** The design it was started from. */
    design: string;
    /** Size of the page when it was drawn. */
    width: number;
    height: number;
    paper: "white" | "cream" | "coated" | "own";
    /** How thick 100 pages are, for a paper of one's own. */
    thickness: number;
    /** Instead of the pages that the book has. */
    pages?: number;
    /** What is printed beyond the cut on each side. */
    bleed: number;
    /** Width of the flaps; 0 without them. */
    flaps: number;
    /** The spine is read upwards. */
    spineUp: boolean;
    /** Lines that show the printer where to cut and fold. */
    marks: boolean;
    ground: CoverGround;
    items: CoverItem[];
    /** The front as a picture, for the e-book. Rust keeps it. */
    front?: string;
}

/** What goes over the picture in the file for the printer. */
export type PrintMark =
    | { kind: "text"; text: string; font: string; bold: boolean; italic: boolean; size: number; x: number; y: number; turn: number; color: number[]; at: number[] }
    | { kind: "bars"; bars: number[][]; x: number; y: number; turn: number; color: number[] };

/** The whole sheet, in millimetres from its top left corner. */
export interface PrintSheet {
    title: string;
    author: string;
    width: number;
    height: number;
    bleed: number;
    folds: number[];
    marks: boolean;
    over: PrintMark[];
}

export const coverApi = {
    getCover: (): Promise<Cover | null> => invoke("get_cover"),
    saveCover: (cover: Cover | null): Promise<void> => invoke("save_cover", { cover }),
    /** The front as a JPEG, for the e-book. */
    setCoverFront: (picture: Uint8Array): Promise<void> => invoke("set_cover_front", picture),
    /** Which fonts can go in a file just as they are. */
    fontsForPrint: (wanted: { family: string; bold: boolean; italic: boolean }[]): Promise<boolean[]> => invoke("fonts_for_print", { wanted }),
    /** Save the PDF for the printer where the user chooses; null when they
     *  cancel. `picture` is a JPEG of the whole sheet. */
    exportCover: (sheet: PrintSheet, picture: Uint8Array, pixels: [number, number]): Promise<string | null> => {
        // One body for both: the length of the text, the text and the picture.
        const text = new TextEncoder().encode(JSON.stringify({ sheet, pixels }));
        const body = new Uint8Array(4 + text.length + picture.length);
        new DataView(body.buffer).setUint32(0, text.length, true);
        body.set(text, 4);
        body.set(picture, 4 + text.length);
        return invoke("export_cover", body);
    },
};
