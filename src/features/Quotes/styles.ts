/// The styles of a quote, in the order of the menu. `quotes.css` draws them;
/// `src-tauri/src/quotes/` describes the same ones for the formats that have
/// no stylesheets.

import type { Drawing } from "../../shared/ui/artwork";
import marks from "./marks.json";

export interface QuoteStyle {
    id: string;
    /** English; translated when drawn. */
    name: string;
    /** The quotation mark or ornament that goes with it. */
    mark: Drawing;
}

/** A drawing of `marks.json`, built by `tools/quotes`. */
const mark = (id: string) => marks.find((m) => m.id === id) as Drawing;

export const QUOTE_STYLES: QuoteStyle[] = [
    { id: "classic", name: "Classic", mark: mark("open") },
    { id: "editorial", name: "Editorial", mark: mark("open") },
    { id: "pull", name: "Pull Quote", mark: mark("open") },
    { id: "ornamental", name: "Ornamental", mark: mark("leaf") },
    { id: "framed", name: "Framed", mark: mark("open") },
    { id: "spotlight", name: "Spotlight", mark: mark("disc") },
    { id: "minimal", name: "Minimal", mark: mark("open") },
    { id: "modern", name: "Modern", mark: mark("close") },
];

/** The style with this id; the first for an empty or unknown one, which is
 *  what quotes written before there were styles have. */
export function findQuoteStyle(id: string | null | undefined): QuoteStyle {
    return QUOTE_STYLES.find((s) => s.id === id) ?? QUOTE_STYLES[0];
}
