/// Runs `onEscape` when the Escape key is pressed.

import { useEffect } from "react";

export function useEscape(onEscape: () => void) {
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.key === "Escape") onEscape();
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [onEscape]);
}
