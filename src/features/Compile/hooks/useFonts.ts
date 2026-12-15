/// The fonts of this computer that a PDF can carry.

import { useEffect, useState } from "react";
import { api } from "../../../shared/ipc";
import { FONTS } from "../lib/compileOptions";

let known: string[] | null = null;

/** The first time they take a moment: until then, a few usual ones. */
export function useFonts(): string[] {
    const [fonts, setFonts] = useState(known ?? FONTS);
    useEffect(() => {
        if (known) return;
        api.listFonts()
            .then((list) => {
                if (list.length) setFonts((known = list));
            })
            .catch(() => undefined);
    }, []);
    return fonts;
}
