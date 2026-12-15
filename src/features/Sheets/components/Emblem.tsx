/// The emblems of the types of sheet: drawings of one line that stand for a
/// sheet without a picture, in the gallery, on the maps and in the binder.

import type { CSSProperties } from "react";

/** By the id that is stored. Each one is a path on a grid of 24 × 24. */
export const EMBLEMS: Record<string, string> = {
    box: "M4 8l8-4.5L20 8v8.5L12 21l-8-4.5zM4 8l8 4.5L20 8M12 12.5V21",
    gem: "M6.5 4.5h11L22 10 12 20.5 2 10zM2 10h20M9 10l3 10.5L15 10M6.5 4.5L9 10l3-5.5L15 10l2.5-5.5",
    sword: "M20.5 3.5L9.5 14.5M20.5 3.5l-5 .8L7.3 12.5M20.5 3.5l-.8 5-8.2 8.2M5.5 11.5l7 7M9 15l-5.5 5.5",
    shield: "M12 3.5l7.5 2.7V12c0 4.6-3.2 7.2-7.5 8.5C7.7 19.2 4.5 16.6 4.5 12V6.2z",
    key: "M12 16.5a4.5 4.5 0 1 1-9 0 4.5 4.5 0 0 1 9 0zM10.7 13.3L20.5 3.5M17.5 6.5l2.5 2.5M14.5 9.5l2 2",
    crown: "M3.5 7.5l4.5 4 4-6.5 4 6.5 4.5-4-1.8 10H5.3zM5.5 20.5h13",
    banner: "M6 3v18M6 4.5h13l-3.5 4.2L19 13H6",
    people: "M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3 19.5c0-3.7 2.5-6 6-6s6 2.3 6 6M16 5.3a3 3 0 0 1 0 5.4M17.5 13.8c2.2.8 3.5 2.9 3.5 5.7",
    heart: "M12 20s-7.5-4.6-7.5-10.2A4.2 4.2 0 0 1 12 7.3a4.2 4.2 0 0 1 7.5 2.5C19.5 15.4 12 20 12 20z",
    blood: "M12 3.5c3 4 6 7 6 10.7a6 6 0 0 1-12 0c0-3.7 3-6.7 6-10.7z",
    magic: "M11 3.5c.9 5 2.9 7 8 8-5.1 1-7.1 3-8 8-.9-5-2.9-7-8-8 5.1-1 7.1-3 8-8zM19 16.5v4M17 18.5h4",
    flame: "M12.5 3c.8 3.7 5 5.5 5 10.7a5.5 5.5 0 0 1-11 0c0-2 .9-3.6 2-4.7.3 1.5.9 2.4 1.9 2.7C10.2 8.5 10.6 5.5 12.5 3z",
    sun: "M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 2.5V5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3L7 7M17 17l1.7 1.7M18.7 5.3L17 7M7 17l-1.7 1.7",
    moon: "M19.5 14.5A8 8 0 1 1 9.5 4.5a6.5 6.5 0 0 0 10 10z",
    star: "M12 3.5l2.6 5.5 6 .8-4.4 4.2 1.1 6L12 17.1 6.7 20l1.1-6L3.4 9.8l6-.8z",
    bolt: "M13.5 3L5 13.5h6L10 21l8.5-11h-6.2z",
    speech: "M4 5h16v11h-9.5L6 19.5V16H4zM8 9h8M8 12.2h5",
    book: "M12 6.5c-2-1.5-5-2-8-1.5V18c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5V5c-3-.5-6 0-8 1.5zM12 6.5v13",
    page: "M6 3.5h8.5L18.5 7.5v13H6zM14 3.5v4.5h4.5M9 12h6.5M9 15.5h6.5",
    feather: "M20 4c-7-.5-12 3-13 11 7 .8 12.5-3.5 13-11zM15 9L4 20",
    paw: "M12 12c-3 0-5.5 3-5.5 5.5 0 1.9 1.4 2.5 2.7 2.5 1.1 0 1.8-.5 2.8-.5s1.7.5 2.8.5c1.3 0 2.7-.6 2.7-2.5C17.5 15 15 12 12 12zM5.3 13.5a1.6 2 0 1 0 0-4 1.6 2 0 0 0 0 4zM9.2 9a1.7 2.2 0 1 0 0-4.4 1.7 2.2 0 0 0 0 4.4zM14.8 9a1.7 2.2 0 1 0 0-4.4 1.7 2.2 0 0 0 0 4.4zM18.7 13.5a1.6 2 0 1 0 0-4 1.6 2 0 0 0 0 4z",
    leaf: "M5 19.5C3.5 10 10 4.5 20 4.5c.5 10-5 15.5-13.5 13.5M5 19.5c2.5-5 5.5-7.5 10-9.5",
    skull: "M12 3.5c-4.7 0-8 3.2-8 7.3 0 2.5 1.2 4.3 3 5.4V20h10v-3.8c1.8-1.1 3-2.9 3-5.4 0-4.1-3.3-7.3-8-7.3zM9 13a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM15 13a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM10.5 17v3M13.5 17v3",
    eye: "M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
    mask: "M3.5 5.5c2.8-1.2 5.7-1.2 8.5 0 2.8-1.2 5.7-1.2 8.5 0v5c0 4.8-3.2 8-8.5 10-5.3-2-8.5-5.2-8.5-10zM6.5 10c1.2-1 2.7-1 4 0M13.5 10c1.3-1 2.8-1 4 0M8.5 14.5c2.2 1.8 4.8 1.8 7 0",
    temple: "M3 9.5L12 4l9 5.5zM5.5 9.5V18M10 9.5V18M14 9.5V18M18.5 9.5V18M3.5 20.5h17M4.5 18h15",
    flask: "M9.5 3.5h5M10.5 3.5v6L5 18.5a1.5 1.5 0 0 0 1.3 2.2h11.4a1.5 1.5 0 0 0 1.3-2.2l-5.5-9v-6M7.7 14.5h8.6",
    gear: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM10.3 3h3.4l.5 2.6 2 1.1 2.5-.9 1.7 3-2 1.7v2.9l2 1.7-1.7 3-2.5-.9-2 1.1-.5 2.7h-3.4l-.5-2.7-2-1.1-2.5.9-1.7-3 2-1.7v-2.9l-2-1.7 1.7-3 2.5.9 2-1.1z",
    hammer: "M13.5 3.5l7 7-3 3-7-7zM13.5 9.5L4 19l2 2 9.5-9.5",
    coin: "M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17zM12 16.5a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9z",
    ship: "M4 15h16.5L18 20H6.5zM12 15V3.5M12 4.5c4 1.2 6.2 4.2 6.5 8H12M12 7c-3 .8-4.7 2.8-5 5.5h5",
    cup: "M7 3.5h10l-.8 6.3a4.2 4.2 0 0 1-8.4 0zM12 14V20.5M8.5 20.5h7",
    music: "M9 17.5V6l10-2v11.5M9 17.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0zM19 15.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z",
    glass: "M6.5 3.5h11M6.5 20.5h11M8 3.5v3C8 9 12 10.5 12 12s-4 3-4 5.5v3M16 3.5v3c0 2.5-4 4-4 5.5s4 3 4 5.5v3",
};

export const DEFAULT_EMBLEM = "page";

const pathOf = (id: string) => EMBLEMS[id] ?? EMBLEMS[DEFAULT_EMBLEM];

/** In the colour of the text around it. */
export function Emblem({ id, size = 16, style }: { id: string; size?: number; style?: CSSProperties }) {
    return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" style={style} aria-hidden="true">
            <path d={pathOf(id)} />
        </svg>
    );
}

/** The icon of the document of a sheet: its emblem in the colour of the type.
 *  The core writes it again when the type changes (`sheets::icon_of`). */
export const sheetIcon = (icon: string, color: string): string => `sheet:${icon}:${color.replace("#", "").toLowerCase()}`;

/** What a `sheetIcon` draws, on the grid of 16 × 16 of the binder. */
export function sheetDrawing(id: string) {
    const [, icon, color] = /^sheet:([a-z]+):([0-9a-f]{6})$/.exec(id) ?? [];
    if (!icon) return null;
    const ink = `#${color}`;
    return (
        <>
            <rect x="1.2" y="1.2" width="13.6" height="13.6" rx="3" fill={ink} fillOpacity="0.16" stroke={ink} strokeWidth="0.9" />
            <path d={pathOf(icon)} transform="translate(2.6 2.6) scale(0.45)" fill="none" stroke={ink} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </>
    );
}
