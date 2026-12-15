/// Drawings of the tools of the map, in the line of `shared/ui/Icons.tsx`.

import type { ReactNode } from "react";

const icon = (children: ReactNode) =>
    function Icon({ size = 18 }: { size?: number }) {
        return (
            <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                {children}
            </svg>
        );
    };

export const IconLand = icon(
    <>
        <path d="M4 13c-1.5-4 2-8.5 6-8 2.5-2 8.5-.5 9 3 2 2.5 1 6.5-2 7-1.5 2.5-5 2-6.5.5-2.5 1.5-5.5.5-6.5-2.5z" />
        <path d="M3 20.5c1.5-1 3-1 4.5 0s3 1 4.5 0 3-1 4.5 0 3 1 4.5 0" />
    </>,
);
export const IconBrush = icon(
    <>
        <path d="M20.5 3.5c-4 1.5-8.5 5.5-11 9.5l2.5 2.5c4-2.5 7-7.5 8.5-12z" />
        <path d="M9.5 13c-3 0-4 2-4 4 0 1.5-1 2.5-2.5 3 4 1.5 9-.5 9-4.5" />
    </>,
);
export const IconStamp = icon(
    <>
        <path d="M2.5 19.5L9 7l3.5 6.5" />
        <path d="M7.2 10.5l1.8 1.5 1.7-1.2" />
        <path d="M17 19.5V16" />
        <path d="M17 6.5c-2.5 1.5-3.8 4.5-3.5 7 .3 1.8 1.6 2.5 3.5 2.5s3.2-.7 3.5-2.5c.3-2.5-1-5.5-3.5-7z" />
        <path d="M2 19.5h20" />
    </>,
);
export const IconLine = icon(
    <>
        <path d="M5 20c0-5 4-4.5 7-7s1-5.5 5-7.5" />
        <circle cx="5" cy="20" r="1.7" />
        <circle cx="18.5" cy="4.5" r="1.7" />
    </>,
);
export const IconLetters = icon(
    <>
        <path d="M5 19L11 5h2l6 14M7.5 14.5h9" />
        <path d="M3.5 19h3.5M17 19h3.5" />
    </>,
);
export const IconPin = icon(
    <>
        <path d="M12 21.5c-4-5-6.5-8.2-6.5-11.5a6.5 6.5 0 0113 0c0 3.3-2.5 6.5-6.5 11.5z" />
        <circle cx="12" cy="10" r="2.4" />
    </>,
);
export const IconRoute = icon(
    <>
        <circle cx="5.5" cy="18.5" r="2.3" />
        <circle cx="18.5" cy="5.5" r="2.3" />
        <path d="M8 18.5h7.5a3.25 3.25 0 000-6.5h-7a3.25 3.25 0 010-6.5H16" strokeDasharray="2.6 2.6" />
    </>,
);
export const IconRuler = icon(
    <>
        <path d="M15.5 3L21 8.5 8.5 21 3 15.5z" />
        <path d="M12.5 6l2 2M9.5 9l2.7 2.700M6.5 12l2 2" />
    </>,
);
export const IconRubber = icon(
    <>
        <path d="M8 20.5l-4.5-4.5a1.5 1.5 0 010-2.100L13.4 4a1.5 1.5 0 012.1 0l4.5 4.5a1.5 1.5 0 010 2.100L10.5 20.5z" />
        <path d="M8 9.5l6.5 6.5M8 20.5h12.5" />
    </>,
);
export const IconBucket = icon(
    <>
        <path d="M11 3.5l8 8-7 7a2 2 0 01-2.8 0L4 13.300a2 2 0 010-2.800l5-5" />
        <path d="M4 12h14.5M21 16c1 1.5 1.2 3.5-.5 3.5S18.8 17.5 21 16z" />
    </>,
);
export const IconBox = icon(<rect x="4" y="5.5" width="16" height="13" rx="1" />);
export const IconOval = icon(<ellipse cx="12" cy="12" rx="8.5" ry="6.5" />);
export const IconLasso = icon(
    <>
        <path d="M7.5 15C4.5 14 3 12 3 9.8 3 6.5 7 4 12 4s9 2.5 9 5.8-4 5.7-9 5.700c-.8 0-1.5-.1-2.3-.2" />
        <path d="M7.5 15a2 2 0 102.2.3C10 18 9 20 6.5 20.5" />
    </>,
);
export const IconRound = icon(<circle cx="12" cy="12" r="7.5" />);
export const IconDice = icon(
    <>
        <rect x="4" y="4" width="16" height="16" rx="3" />
        <path d="M8.5 8.5h.01M15.5 8.5h.01M12 12h.01M8.5 15.5h.01M15.5 15.5h.01" strokeWidth={2.6} />
    </>,
);
export const IconStyle = icon(
    <>
        <path d="M3.5 6l5.5-2 6 2 5.5-2v14L15 20l-6-2-5.5 2z" />
        <path d="M9 4v14M15 6v14" />
    </>,
);
export const IconMaps = icon(
    <>
        <rect x="3.5" y="3.5" width="7" height="7" rx="1" />
        <rect x="13.5" y="3.5" width="7" height="7" rx="1" />
        <rect x="3.5" y="13.5" width="7" height="7" rx="1" />
        <rect x="13.5" y="13.5" width="7" height="7" rx="1" />
    </>,
);
export const IconFlip = icon(
    <>
        <path d="M12 3.5v17" strokeDasharray="2 2.5" />
        <path d="M9 7v10H3.5zM15 7v10h5.5z" />
    </>,
);
