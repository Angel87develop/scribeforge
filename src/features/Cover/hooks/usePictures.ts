/// The pictures of the project that the cover uses, ready to be drawn.

import { useEffect, useRef, useState } from "react";
import { readBitmap } from "../../World Map/lib/assets";

export function usePictures(ids: readonly string[], onError: (message: string) => void): ReadonlyMap<string, ImageBitmap> {
    const [pictures, setPictures] = useState<ReadonlyMap<string, ImageBitmap>>(new Map());
    const asked = useRef(new Set<string>());
    const fail = useRef(onError);
    fail.current = onError;
    const key = ids.join(" ");
    useEffect(() => {
        for (const id of key ? key.split(" ") : []) {
            if (asked.current.has(id)) continue;
            asked.current.add(id);
            readBitmap(id)
                .then((bitmap) => setPictures((old) => new Map(old).set(id, bitmap)))
                .catch((e) => fail.current(String(e)));
        }
    }, [key]);
    return pictures;
}
