/// The image of a stored portrait, or null while it loads (or without one).

import { useEffect, useState } from "react";
import { loadPortrait, type PortraitImage } from "../lib/portrait";

export function usePortrait(id: string | undefined): PortraitImage | null {
    const [loaded, setLoaded] = useState<{ id: string; image: PortraitImage } | null>(null);
    useEffect(() => {
        if (!id) return;
        let cancelled = false;
        loadPortrait(id)
            .then((image) => !cancelled && setLoaded({ id, image }))
            .catch(() => undefined); // The initial stays in its place.
        return () => {
            cancelled = true;
        };
    }, [id]);
    return loaded && loaded.id === id ? loaded.image : null;
}
