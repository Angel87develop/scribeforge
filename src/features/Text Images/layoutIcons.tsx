/// Drawings of how a picture sits with the text, for the panel. The frame is
/// the picture; the lines are the text.

import type { ReactNode } from "react";
import type { PictureLayout } from "../Editor/textImageCommands";

const DRAWINGS: Record<PictureLayout, ReactNode> = {
    inline: (
        <>
            <path d="M3 5h18M14 13h7M3 19h18" />
            <rect x="3" y="9" width="8" height="6" rx="1" />
        </>
    ),
    line: (
        <>
            <path d="M3 4h18M3 20h18" />
            <rect x="6" y="8" width="12" height="8" rx="1" />
        </>
    ),
    wrap: (
        <>
            <path d="M15 5h6M15 10h6M15 15h6M3 20h18" />
            <rect x="3" y="5" width="9" height="10" rx="1" />
        </>
    ),
    behind: (
        <>
            <rect x="6" y="4" width="12" height="16" rx="1" fill="currentColor" stroke="none" opacity="0.28" />
            <path d="M3 7h18M3 12h18M3 17h18" />
        </>
    ),
    front: (
        <>
            <path d="M3 7h3M18 7h3M3 12h3M18 12h3M3 17h3M18 17h3" />
            <rect x="8" y="4" width="8" height="16" rx="1" fill="currentColor" fillOpacity="0.28" />
        </>
    ),
    page: (
        <>
            <rect x="5" y="2.5" width="14" height="19" rx="1" />
            <path d="M5 17l4.5-5 3.5 3.5 2-2 4 4" />
            <circle cx="14.5" cy="8" r="1.5" />
        </>
    ),
};

export function LayoutIcon({ layout }: { layout: PictureLayout }) {
    return (
        <svg
            width={22}
            height={22}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.6}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
        >
            {DRAWINGS[layout]}
        </svg>
    );
}
