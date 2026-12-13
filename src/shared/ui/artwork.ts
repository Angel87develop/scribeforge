/// Small vector drawings kept in JSON files that the compiler reads as well
/// (see `src-tauri/src/artwork/`): the ornaments of the scene breaks and the
/// marks of the quotes. The scripts in `tools/` draw them.

/** Units per em: the drawings scale with the size of the text. */
const EM = 400;

export interface Drawing {
    id: string;
    /** Size of the drawing, in units. */
    w: number;
    h: number;
    parts: Part[];
}

/** One path: a stroke when it has a width, otherwise a filled shape. */
interface Part {
    d: string;
    /** Stroke width. */
    s?: number;
    /** 1 when overlapping outlines cut holes. */
    e?: number;
}

/** The drawing as SVG markup, in the colour and size of the text around it. */
export function artwork({ w, h, parts }: Drawing): string {
    const paths = parts.map(({ d, s, e }) =>
        s
            ? `<path d="${d}" fill="none" stroke="currentColor" stroke-width="${s}" stroke-linecap="round" stroke-linejoin="round"/>`
            : `<path d="${d}" fill="currentColor"${e ? ' fill-rule="evenodd"' : ""}/>`,
    );
    return `<svg viewBox="0 0 ${w} ${h}" style="width:${(w / EM).toFixed(2)}em;height:auto;max-width:100%" aria-hidden="true">${paths.join("")}</svg>`;
}
