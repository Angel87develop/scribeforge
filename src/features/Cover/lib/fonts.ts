/// Which font each design uses: the first one of its kind that this computer
/// has. They are the ones of the system; a PDF can carry all of them.

export type FontKind = "book" | "elegant" | "sans" | "light" | "heavy" | "condensed" | "deco" | "hand";

export const KINDS: Record<FontKind, string[]> = {
    book: ["Garamond", "EB Garamond", "Baskerville Old Face", "Baskerville", "Palatino Linotype", "Book Antiqua", "Palatino", "Georgia", "Constantia", "DejaVu Serif"],
    elegant: ["Bodoni MT", "Didot", "Playfair Display", "Bell MT", "Constantia", "Georgia", "DejaVu Serif"],
    sans: ["Avenir Next", "Futura", "Lato", "Gill Sans MT", "Segoe UI", "Open Sans", "Helvetica Neue", "Arial", "DejaVu Sans"],
    light: ["Segoe UI Light", "Lato Light", "Avenir Next", "Calibri Light", "Corbel Light", "Helvetica Neue", "Arial", "DejaVu Sans"],
    heavy: ["Impact", "Haettenschweiler", "Arial Black", "Franklin Gothic Medium", "Arial", "DejaVu Sans"],
    condensed: ["Bahnschrift", "Franklin Gothic Medium", "DIN Condensed", "Arial Narrow", "Tahoma", "Arial", "DejaVu Sans"],
    deco: ["Century Gothic", "Futura", "Corbel Light", "Segoe UI Light", "Candara Light", "Arial", "DejaVu Sans"],
    hand: ["Segoe Script", "Ink Free", "Gabriola", "Bradley Hand", "Segoe Print", "Georgia"],
};

export const fontOf = (kind: FontKind, installed: readonly string[]): string => KINDS[kind].find((f) => installed.includes(f)) ?? "Georgia";

/** One of each kind, for the list of fonts. */
export const forCovers = (installed: readonly string[]): string[] => [...new Set(Object.values(KINDS).flat())].filter((f) => installed.includes(f)).sort();
