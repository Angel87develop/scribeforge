/// A short message over the map that goes away by itself. The problems of the
/// workspace are shown here too, because the map covers its status bar.

import { useCallback, useEffect, useRef, useState } from "react";

const NOTICE_MS = 3200;

export function useNotice(error: string | null) {
    const [notice, setNotice] = useState<string | null>(null);
    useEffect(() => {
        if (!notice) return;
        const timer = window.setTimeout(() => setNotice(null), NOTICE_MS);
        return () => window.clearTimeout(timer);
    }, [notice]);

    const last = useRef(error);
    useEffect(() => {
        if (error && error !== last.current) setNotice(error);
        last.current = error;
    }, [error]);

    /** Null takes away the one there is. */
    const say = useCallback((message: string | null) => setNotice(message), []);
    return { notice, say };
}
