/// Inline SVG icons for ScribeForge.
///
/// Each icon is a small React component rendering a 16x16 (or 24x24) SVG with
/// `currentColor` strokes/fills so they inherit text colour. No external icon
/// library is used, keeping the bundle small and the iconography uniform.

import type { CSSProperties } from "react";

interface IconProps {
    size?: number;
    className?: string;
    style?: CSSProperties;
}

function svg(size: number, className: string | undefined, style: CSSProperties | undefined, children: React.ReactNode) {
    return (
        <svg
            width={size}
            height={size}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.8}
            strokeLinecap="round"
            strokeLinejoin="round"
            className={className}
            style={style}
            aria-hidden="true"
        >
            {children}
        </svg>
    );
}

export function IconDocument({ size = 16, className, style }: IconProps) {
    return svg(size, className, style, (
        <>
            <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
            <path d="M14 3v5h5" />
            <path d="M9 13h6M9 17h6" />
        </>
    ));
}

export function IconFolder({ size = 16, className, style }: IconProps) {
    return svg(size, className, style, (
        <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
    ));
}

export function IconFolderOpen({ size = 16, className, style }: IconProps) {
    return svg(size, className, style, (
        <>
            <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v1H3z" />
            <path d="M3 9h18l-2 8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
        </>
    ));
}

export function IconBook({ size = 16, className, style }: IconProps) {
    return svg(size, className, style, (
        <>
            <path d="M4 5a2 2 0 0 1 2-2h12v18H6a2 2 0 0 1-2-2z" />
            <path d="M4 5v14" />
            <path d="M8 7h6M8 11h6" />
        </>
    ));
}

/** The cover of a book: its spine, a drawing and the title. */
export function IconCover({ size = 16, className, style }: IconProps) {
    return svg(size, className, style, (
        <>
            <path d="M6 3h12.5a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H6a1.5 1.5 0 0 1-1.5-1.5v-15A1.5 1.5 0 0 1 6 3zM8 3v18" />
            <path d="M11 7.5h5.5M10.800 17l2-2.8 1.5 1.7 1.2-1.4 1.7 2.5z" />
        </>
    ));
}

/** The marks where a sheet is cut. */
export function IconCutMarks({ size = 16, className, style }: IconProps) {
    return svg(size, className, style, (
        <>
            <path d="M7 2v3M2 7h3M17 2v3M22 7h-3M7 22v-3M2 17h3M17 22v-3M22 17h-3" />
            <path d="M8 8h8v8H8z" />
        </>
    ));
}

export function IconOpenBook({ size = 16, className, style }: IconProps) {
    return svg(size, className, style, (
        <>
            <path d="M12 6.5C10 5 7 4.4 3 4.5v13.8c4-.1 7 .5 9 2 2-1.5 5-2.1 9-2V4.5c-4-.1-7 .5-9 2z" />
            <path d="M12 6.5v13.8" />
        </>
    ));
}

export function IconPen({ size = 16, className, style }: IconProps) {
    return svg(size, className, style, (
        <>
            <path d="M12 20h9" />
            <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" />
        </>
    ));
}

export function IconOpen({ size = 16, className, style }: IconProps) {
    return svg(size, className, style, (
        <>
            <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v1" />
            <path d="M3 9h18l-2 8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
        </>
    ));
}

export function IconClock({ size = 16, className, style }: IconProps) {
    return svg(size, className, style, (
        <>
            <circle cx="12" cy="12" r="9" />
            <path d="M12 7v5l3 2" />
        </>
    ));
}

export function IconClose({ size = 16, className, style }: IconProps) {
    return svg(size, className, style, (
        <>
            <path d="M6 6l12 12" />
            <path d="M18 6L6 18" />
        </>
    ));
}

export function IconSettings({ size = 16, className, style }: IconProps) {
    return svg(size, className, style, (
        <>
            <circle cx="12" cy="12" r="3" />
            <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.6 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.6a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
        </>
    ));
}

/** An italic "i" in a ring; inside an `.open` button the ring is filled. */
export function IconInspector({ size = 16, className, style }: IconProps) {
    return svg(size, `icon-inspector${className ? ` ${className}` : ""}`, style, (
        <>
            <circle cx="12" cy="12" r="10.5" />
            <g className="icon-inspector-letter">
                <path d="M9.6 10.6h2.9l-1.7 6.1q-.2.9.7.9 1 0 1.9-1" />
                <circle cx="13.6" cy="6.7" r="1.35" fill="currentColor" stroke="none" />
            </g>
        </>
    ));
}

export function IconSearch({ size = 16, className, style }: IconProps) {
    return svg(size, className, style, (
        <>
            <circle cx="11" cy="11" r="7" />
            <path d="M21 21l-4.3-4.3" />
        </>
    ));
}

export function IconSave({ size = 16, className, style }: IconProps) {
    return svg(size, className, style, (
        <>
            <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" />
            <path d="M17 21v-8H7v8M7 3v5h8" />
        </>
    ));
}

export function IconTrash({ size = 16, className, style }: IconProps) {
    return svg(size, className, style, (
        <>
            <path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m3 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
            <path d="M10 11v6M14 11v6" />
        </>
    ));
}

export function IconChevronRight({ size = 16, className, style }: IconProps) {
    return svg(size, className, style, <path d="M9 6l6 6-6 6" />);
}

export function IconChevronDown({ size = 16, className, style }: IconProps) {
    return svg(size, className, style, <path d="M6 9l6 6 6-6" />);
}

export function IconPlus({ size = 16, className, style }: IconProps) {
    return svg(size, className, style, (
        <>
            <path d="M12 5v14M5 12h14" />
        </>
    ));
}

export function IconTarget({ size = 16, className, style }: IconProps) {
    return svg(size, className, style, (
        <>
            <circle cx="12" cy="12" r="9" />
            <circle cx="12" cy="12" r="5" />
            <circle cx="12" cy="12" r="1" />
        </>
    ));
}

export function IconList({ size = 16, className, style }: IconProps) {
    return svg(size, className, style, (
        <>
            <path d="M8 6h13M8 12h13M8 18h13" />
            <path d="M3 6h.01M3 12h.01M3 18h.01" />
        </>
    ));
}

export function IconCards({ size = 16, className, style }: IconProps) {
    return svg(size, className, style, (
        <>
            <rect x="3" y="4" width="7" height="9" rx="1" />
            <rect x="14" y="4" width="7" height="9" rx="1" />
            <rect x="3" y="15" width="7" height="5" rx="1" />
            <rect x="14" y="15" width="7" height="5" rx="1" />
        </>
    ));
}

export function IconExport({ size = 16, className, style }: IconProps) {
    return svg(size, className, style, (
        <>
            <path d="M12 3v12" />
            <path d="M7 8l5-5 5 5" />
            <path d="M5 21h14" />
        </>
    ));
}

export function IconImport({ size = 16, className, style }: IconProps) {
    return svg(size, className, style, (
        <>
            <path d="M12 3v12" />
            <path d="M7 10l5 5 5-5" />
            <path d="M5 21h14" />
        </>
    ));
}

export function IconTimer({ size = 16, className, style }: IconProps) {
    return svg(size, className, style, (
        <>
            <circle cx="12" cy="13" r="8" />
            <path d="M12 9v4l2.5 2.5" />
            <path d="M10 2h4" />
            <path d="M12 2v3" />
        </>
    ));
}

export function IconRefresh({ size = 16, className, style }: IconProps) {
    return svg(size, className, style, (
        <>
            <path d="M21 2v6h-6" />
            <path d="M3 12a9 9 0 0 1 15-6.7L21 8" />
            <path d="M3 22v-6h6" />
            <path d="M21 12a9 9 0 0 1-15 6.7L3 16" />
        </>
    ));
}

export function IconFolderTree({ size = 16, className, style }: IconProps) {
    return svg(size, className, style, (
        <>
            <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
            <path d="M9 13h6M9 17h4" />
        </>
    ));
}

export function IconBold({ size = 16, className, style }: IconProps) {
    return svg(size, className, style, (
        <path d="M7 4h6a3.5 3.5 0 0 1 0 7H7zm0 7h7a3.5 3.5 0 0 1 0 7H7z" />
    ));
}

export function IconItalic({ size = 16, className, style }: IconProps) {
    return svg(size, className, style, (
        <>
            <path d="M14 4h-4M10 20H6M14.5 4L9.5 20" />
        </>
    ));
}

export function IconUnderline({ size = 16, className, style }: IconProps) {
    return svg(size, className, style, (
        <>
            <path d="M7 4v7a5 5 0 0 0 10 0V4" />
            <path d="M5 20h14" />
        </>
    ));
}

export function IconStrike({ size = 16, className, style }: IconProps) {
    return svg(size, className, style, (
        <>
            <path d="M16 7c-.5-2-2-3-4-3-2.5 0-4 1.5-4 3.5 0 1.5 1 2.5 3 3.5M8 17c.5 2 2 3 4 3 2.5 0 4-1.5 4-3.5 0-.8-.3-1.5-.9-2.1" />
            <path d="M4 12h16" />
        </>
    ));
}

export function IconAlignLeft({ size = 16, className, style }: IconProps) {
    return svg(size, className, style, (
        <>
            <path d="M4 6h16M4 12h10M4 18h14" />
        </>
    ));
}

export function IconAlignCenter({ size = 16, className, style }: IconProps) {
    return svg(size, className, style, (
        <>
            <path d="M4 6h16M7 12h10M6 18h12" />
        </>
    ));
}

export function IconAlignRight({ size = 16, className, style }: IconProps) {
    return svg(size, className, style, (
        <>
            <path d="M4 6h16M10 12h10M6 18h14" />
        </>
    ));
}

export function IconAlignJustify({ size = 16, className, style }: IconProps) {
    return svg(size, className, style, (
        <>
            <path d="M4 6h16M4 12h16M4 18h16" />
        </>
    ));
}

export function IconListOrdered({ size = 16, className, style }: IconProps) {
    return svg(size, className, style, (
        <>
            <path d="M10 6h11M10 12h11M10 18h11" />
            <path d="M4 6l1.5-1v4M4 14c0-1 2-1 2 0s-2 1-2 2 2 1 2 2" strokeWidth={1.4} />
        </>
    ));
}

export function IconListBullet({ size = 16, className, style }: IconProps) {
    return svg(size, className, style, (
        <>
            <path d="M9 6h12M9 12h12M9 18h12" />
            <circle cx="4.5" cy="6" r="1.2" fill="currentColor" stroke="none" />
            <circle cx="4.5" cy="12" r="1.2" fill="currentColor" stroke="none" />
            <circle cx="4.5" cy="18" r="1.2" fill="currentColor" stroke="none" />
        </>
    ));
}

export function IconUndo({ size = 16, className, style }: IconProps) {
    return svg(size, className, style, (
        <>
            <path d="M4 8h9a5 5 0 0 1 0 10H8" />
            <path d="M4 8l4-4M4 8l4 4" />
        </>
    ));
}

export function IconRedo({ size = 16, className, style }: IconProps) {
    return svg(size, className, style, (
        <>
            <path d="M20 8h-9a5 5 0 0 0 0 10h5" />
            <path d="M20 8l-4-4M20 8l-4 4" />
        </>
    ));
}

export function IconScissors({ size = 16, className, style }: IconProps) {
    return svg(size, className, style, (
        <>
            <circle cx="6" cy="6" r="2.5" />
            <circle cx="6" cy="18" r="2.5" />
            <path d="M8 8L20 18M8 16L20 6" />
        </>
    ));
}

export function IconCopy({ size = 16, className, style }: IconProps) {
    return svg(size, className, style, (
        <>
            <rect x="9" y="9" width="12" height="12" rx="2" />
            <path d="M5 15V5a2 2 0 0 1 2-2h10" />
        </>
    ));
}

export function IconPaste({ size = 16, className, style }: IconProps) {
    return svg(size, className, style, (
        <>
            <path d="M9 4h6v3H9z" />
            <path d="M15 4h2a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
        </>
    ));
}

export function IconSidebar({ size = 16, className, style }: IconProps) {
    return svg(size, className, style, (
        <>
            <rect x="3" y="4" width="18" height="16" rx="2" />
            <path d="M9 4v16" />
        </>
    ));
}

export function IconPanelRight({ size = 16, className, style }: IconProps) {
    return svg(size, className, style, (
        <>
            <rect x="3" y="4" width="18" height="16" rx="2" />
            <path d="M15 4v16" />
        </>
    ));
}

export function IconMaximize({ size = 16, className, style }: IconProps) {
    return svg(size, className, style, (
        <>
            <path d="M8 3H5a2 2 0 0 0-2 2v3M16 3h3a2 2 0 0 1 2 2v3M8 21H5a2 2 0 0 1-2-2v-3M16 21h3a2 2 0 0 0 2-2v-3" />
        </>
    ));
}

export function IconText({ size = 16, className, style }: IconProps) {
    return svg(size, className, style, (
        <>
            <path d="M4 6V4h16v2M12 4v16M9 20h6" />
        </>
    ));
}

export function IconLink({ size = 16, className, style }: IconProps) {
    return svg(size, className, style, (
        <>
            <path d="M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1.5 1.5" />
            <path d="M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1.5-1.5" />
        </>
    ));
}

export function IconKeyboard({ size = 16, className, style }: IconProps) {
    return svg(size, className, style, (
        <>
            <rect x="2" y="6" width="20" height="12" rx="2" />
            <path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M6 14h12" />
        </>
    ));
}

export function IconInfo({ size = 16, className, style }: IconProps) {
    return svg(size, className, style, (
        <>
            <circle cx="12" cy="12" r="9" />
            <path d="M12 11v5M12 8h.01" />
        </>
    ));
}

export function IconHelp({ size = 16, className, style }: IconProps) {
    return svg(size, className, style, (
        <>
            <circle cx="12" cy="12" r="9" />
            <path d="M9.5 9.5a2.5 2.5 0 1 1 3.4 2.3c-.8.3-.9 1-.9 1.7" />
            <path d="M12 17h.01" />
        </>
    ));
}

export function IconExternal({ size = 16, className, style }: IconProps) {
    return svg(size, className, style, (
        <>
            <path d="M14 3h7v7" />
            <path d="M21 3l-9 9" />
            <path d="M19 13v6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
        </>
    ));
}

export function IconStar({ size = 16, className, style }: IconProps) {
    return svg(size, className, style, (
        <path d="M12 3l2.7 5.6 6.3.9-4.5 4.4 1 6.1-5.5-2.9-5.5 2.9 1-6.1L3 9.5l6.3-.9z" />
    ));
}

export function IconImage({ size = 16, className, style }: IconProps) {
    return svg(size, className, style, (
        <>
            <rect x="3" y="4" width="18" height="16" rx="2" />
            <circle cx="8.5" cy="9.5" r="1.5" />
            <path d="M21 16l-5-5-9 9" />
        </>
    ));
}

export function IconDownload({ size = 16, className, style }: IconProps) {
    return svg(size, className, style, (
        <>
            <path d="M12 3v12" />
            <path d="M7 10l5 5 5-5" />
            <path d="M5 21h14" />
        </>
    ));
}

export function IconExpand({ size = 16, className, style }: IconProps) {
    return svg(size, className, style, (
        <>
            <path d="M15 3h6v6" />
            <path d="M9 21H3v-6" />
            <path d="M21 3l-7 7" />
            <path d="M3 21l7-7" />
        </>
    ));
}

export function IconComment({ size = 16, className, style }: IconProps) {
    return svg(size, className, style, (
        <>
            <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1.1-4.6A8 8 0 1 1 21 12z" />
            <path d="M9 10.5h6M9 13.5h4" />
        </>
    ));
}

export function IconCamera({ size = 16, className, style }: IconProps) {
    return svg(size, className, style, (
        <>
            <path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z" />
            <circle cx="12" cy="13" r="3.5" />
        </>
    ));
}

export function IconChart({ size = 16, className, style }: IconProps) {
    return svg(size, className, style, (
        <>
            <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />
        </>
    ));
}

export function IconReplace({ size = 16, className, style }: IconProps) {
    return svg(size, className, style, (
        <>
            <path d="M4 7h11l-3-3M20 17H9l3 3" />
        </>
    ));
}

export function IconCheck({ size = 16, className, style }: IconProps) {
    return svg(size, className, style, (
        <>
            <path d="M4 12.5l5 5L20 6.5" />
        </>
    ));
}

export function IconRelations({ size = 16, className, style }: IconProps) {
    return svg(size, className, style, (
        <>
            <circle cx="6" cy="6" r="2.7" />
            <circle cx="18" cy="8" r="2.7" />
            <circle cx="10" cy="18" r="2.7" />
            <path d="M8.6 6.5l6.7 1M6.9 8.6l2.2 6.8M16.4 10.2l-4.7 5.6" />
        </>
    ));
}

/** Index cards, one over another. */
export function IconSheets({ size = 16, className, style }: IconProps) {
    return svg(size, className, style, (
        <>
            <rect x="3.5" y="9" width="17" height="11.5" rx="1.5" />
            <path d="M5.5 6.2h13M7.5 3.5h9M7 13h5.5M7 16.5h9" />
        </>
    ));
}

/** A couple over their children. */
export function IconFamilyTree({ size = 16, className, style }: IconProps) {
    return svg(size, className, style, (
        <>
            <circle cx="7" cy="5.6" r="2.6" />
            <circle cx="17" cy="5.6" r="2.6" />
            <path d="M9.6 5.6h4.8M12 5.6v6.2M5 15.4v-1.6a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v1.6M12 11.8v3.6" />
            <circle cx="5" cy="18" r="2.6" />
            <circle cx="12" cy="18" r="2.6" />
            <circle cx="19" cy="18" r="2.6" />
        </>
    ));
}

export function IconHand({ size = 16, className, style }: IconProps) {
    return svg(size, className, style, (
        <>
            <path d="M8 12.5V6a1.5 1.5 0 0 1 3 0v5M11 11V4.5a1.5 1.5 0 0 1 3 0V11M14 11V6a1.5 1.5 0 0 1 3 0v8a6.5 6.5 0 0 1-6.5 6.5c-2.6 0-4-1-5.2-3.2L3.2 13a1.4 1.4 0 0 1 2.4-1.5L8 14.5" />
        </>
    ));
}

export function IconCursor({ size = 16, className, style }: IconProps) {
    return svg(size, className, style, (
        <>
            <path d="M5 3.5l13.5 7-6 1.8-2.3 6.2z" />
        </>
    ));
}

export function IconEraser({ size = 16, className, style }: IconProps) {
    return svg(size, className, style, (
        <>
            <path d="M8.5 19.5l-4.6-4.6a1.5 1.5 0 0 1 0-2.1l8.9-8.9a1.5 1.5 0 0 1 2.1 0l5.2 5.2a1.5 1.5 0 0 1 0 2.1l-8.3 8.3zM8.5 8.3l7.2 7.2M8 19.5h12" />
        </>
    ));
}

export function IconShapes({ size = 16, className, style }: IconProps) {
    return svg(size, className, style, (
        <>
            <path d="M12 3l4.5 7.5h-9z" />
            <rect x="3.5" y="13.5" width="7" height="7" rx="1" />
            <circle cx="17" cy="17" r="3.5" />
        </>
    ));
}

export function IconNote({ size = 16, className, style }: IconProps) {
    return svg(size, className, style, (
        <>
            <path d="M5 4h14a1 1 0 0 1 1 1v9.5L14.5 20H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1z" />
            <path d="M20 14.5h-4.5a1 1 0 0 0-1 1V20" />
        </>
    ));
}

export function IconQuote({ size = 16, className, style }: IconProps) {
    return svg(size, className, style, (
        <>
            <path d="M10 7c-3.3.7-5 2.8-5 6v4h5v-5H7.4c0-1.6.9-2.7 2.6-3.2zM19 7c-3.3.7-5 2.8-5 6v4h5v-5h-2.6c0-1.6.9-2.7 2.6-3.2z" />
        </>
    ));
}

export function IconTasks({ size = 16, className, style }: IconProps) {
    return svg(size, className, style, (
        <>
            <path d="M4 6.5l1.6 1.6L8.5 5M4 13l1.6 1.6 2.9-3.1M4 19.5l1.6 1.6L8.5 18M12 7h8M12 13.5h8M12 20h8" />
        </>
    ));
}

export function IconPalette({ size = 16, className, style }: IconProps) {
    return svg(size, className, style, (
        <>
            <path d="M12 3.5a8.5 8.5 0 0 0 0 17c1.5 0 2-.9 2-1.8 0-1.4-1-1.7-1-2.9 0-1 .8-1.8 2-1.8h2.2c2 0 3.3-1.3 3.3-3.3 0-4-3.7-7.2-8.5-7.2z" />
            <path d="M7.5 12h.01M9.5 8h.01M14.5 7.5h.01" strokeWidth={2.6} />
        </>
    ));
}

export function IconEye({ size = 16, className, style }: IconProps) {
    return svg(size, className, style, (
        <>
            <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" />
            <circle cx="12" cy="12" r="2.8" />
        </>
    ));
}

export function IconEyeOff({ size = 16, className, style }: IconProps) {
    return svg(size, className, style, (
        <>
            <path d="M4 4l16 16M9.5 5.8A9.5 9.5 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a16 16 0 0 1-3 3.7M6.3 7.3A16 16 0 0 0 2.5 12S6 18.5 12 18.5a9.5 9.5 0 0 0 4-.9M10 10a2.8 2.8 0 0 0 4 4" />
        </>
    ));
}

export function IconLock({ size = 16, className, style }: IconProps) {
    return svg(size, className, style, (
        <>
            <rect x="5" y="11" width="14" height="9" rx="1.5" />
            <path d="M8 11V8a4 4 0 0 1 8 0v3" />
        </>
    ));
}

export function IconUnlock({ size = 16, className, style }: IconProps) {
    return svg(size, className, style, (
        <>
            <rect x="5" y="11" width="14" height="9" rx="1.5" />
            <path d="M8 11V8a4 4 0 0 1 7.7-1.5" />
        </>
    ));
}

export function IconFit({ size = 16, className, style }: IconProps) {
    return svg(size, className, style, (
        <>
            <path d="M4 9V5a1 1 0 0 1 1-1h4M15 4h4a1 1 0 0 1 1 1v4M20 15v4a1 1 0 0 1-1 1h-4M9 20H5a1 1 0 0 1-1-1v-4" />
        </>
    ));
}

export function IconMinimap({ size = 16, className, style }: IconProps) {
    return svg(size, className, style, (
        <>
            <rect x="3.5" y="5" width="17" height="14" rx="1.5" />
            <rect x="11.5" y="11" width="6" height="5" rx=".5" />
        </>
    ));
}

export function IconArrange({ size = 16, className, style }: IconProps) {
    return svg(size, className, style, (
        <>
            <rect x="9" y="3.5" width="6" height="5" rx="1" />
            <rect x="3.5" y="15.5" width="6" height="5" rx="1" />
            <rect x="14.5" y="15.5" width="6" height="5" rx="1" />
            <path d="M12 8.5V12M6.5 15.5V12h11v3.5" />
        </>
    ));
}

export function IconSliders({ size = 16, className, style }: IconProps) {
    return svg(size, className, style, (
        <>
            <path d="M4 7h9M17 7h3M4 17h3M11 17h9" />
            <circle cx="15" cy="7" r="2" />
            <circle cx="9" cy="17" r="2" />
        </>
    ));
}

export function IconSwap({ size = 16, className, style }: IconProps) {
    return svg(size, className, style, (
        <>
            <path d="M4 8.5h15l-3.5-3.5M20 15.5H5L8.5 19" />
        </>
    ));
}

export function IconArrowRight({ size = 16, className, style }: IconProps) {
    return svg(size, className, style, (
        <>
            <path d="M4 12h15M13.5 6.5L19 12l-5.5 5.5" />
        </>
    ));
}

export function IconArrowBoth({ size = 16, className, style }: IconProps) {
    return svg(size, className, style, (
        <>
            <path d="M3.5 12h17M8.5 7l-5 5 5 5M15.5 7l5 5-5 5" />
        </>
    ));
}

export function IconMinus({ size = 16, className, style }: IconProps) {
    return svg(size, className, style, (
        <>
            <path d="M5 12h14" />
        </>
    ));
}

export function IconToFront({ size = 16, className, style }: IconProps) {
    return svg(size, className, style, (
        <>
            <rect x="4" y="4" width="11" height="11" rx="1" fill="currentColor" stroke="none" />
            <path d="M19 9v10a1 1 0 0 1-1 1H9" />
        </>
    ));
}

export function IconToBack({ size = 16, className, style }: IconProps) {
    return svg(size, className, style, (
        <>
            <path d="M15 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1h3" />
            <rect x="9.5" y="9.5" width="10.5" height="10.5" rx="1" fill="currentColor" stroke="none" />
        </>
    ));
}

export function IconPlace({ size = 16, className, style }: IconProps) {
    return svg(size, className, style, (
        <>
            <path d="M12 21s-6.5-6.1-6.5-11a6.5 6.5 0 0 1 13 0c0 4.9-6.5 11-6.5 11z" />
            <circle cx="12" cy="10" r="2.4" />
        </>
    ));
}

export function IconPlaceMap({ size = 16, className, style }: IconProps) {
    return svg(size, className, style, (
        <>
            <path d="M9 5L3.5 7v13L9 18l6 2 5.5-2v-6M9 5v13M15 14v6" />
            <path d="M16.5 11.5s-3.5-3.2-3.5-5.7a3.5 3.5 0 0 1 7 0c0 2.5-3.5 5.7-3.5 5.7z" />
        </>
    ));
}

export function IconWorldMap({ size = 16, className, style }: IconProps) {
    return svg(size, className, style, (
        <>
            <path d="M3 6.5l6-2.5 6 2.5 6-2.5v13.5L15 20l-6-2.5L3 20z" />
            <path d="M6.2 13.6l1.3-1M10 11l1.6.6M14 12l1.4-1M16.6 7.8l2.4 2.4M19 7.8l-2.4 2.4" />
        </>
    ));
}

export function IconCity({ size = 16, className, style }: IconProps) {
    return svg(size, className, style, (
        <>
            <path d="M3.5 20.5V11h5v9.5M8.5 20.5V4l6 2.5v14M14.5 20.5V10h6v10.5M2 20.5h20" />
            <path d="M11.5 9v.01M11.5 12.5v.01M11.5 16v.01M17.5 13.5v.01M17.5 17v.01M6 14.5v.01" />
        </>
    ));
}

export function IconVillage({ size = 16, className, style }: IconProps) {
    return svg(size, className, style, (
        <>
            <path d="M2.5 12.5L8 7.5l5.5 5M4 11.5v8.5h8v-8.5M14.5 9.5L17 7.3l4.5 4M15 12.5V20h5v-9.7M2 20h20" />
            <path d="M6.8 20v-4h2.4v4" />
        </>
    ));
}

export function IconCastle({ size = 16, className, style }: IconProps) {
    return svg(size, className, style, (
        <>
            <path d="M4 20.5V5h2.5v2.5H9V5h1.5v5h3V5H15v2.5h2.5V5H20v15.5zM4 11.5h6.5M13.5 11.5H20" />
            <path d="M10 20.5V17a2 2 0 0 1 4 0v3.5" />
        </>
    ));
}

export function IconBuilding({ size = 16, className, style }: IconProps) {
    return svg(size, className, style, (
        <>
            <path d="M3 11.5L12 4l9 7.5M5.5 9.7V20h13V9.7M16 7.2V4.5h2v4.3" />
            <path d="M10 20v-5.5h4V20" />
        </>
    ));
}

export function IconRegion({ size = 16, className, style }: IconProps) {
    return svg(size, className, style, (
        <>
            <path d="M6 21V4M6 4.5h11.5l-2.3 3.7 2.3 3.8H6" />
            <path d="M3 21h6M12.5 21h1.5M17.5 21H19" />
        </>
    ));
}

export function IconForest({ size = 16, className, style }: IconProps) {
    return svg(size, className, style, (
        <>
            <path d="M8 3.5L4.3 9h2L3 14h10L9.7 9h2zM8 14v6.5" />
            <path d="M16.5 8.5l-2 3.2M16.5 8.5l3 4.5h-1.6l3.1 4.5h-8M17 17.5v3M3 20.5h18" />
        </>
    ));
}

export function IconMountain({ size = 16, className, style }: IconProps) {
    return svg(size, className, style, (
        <>
            <path d="M2.5 19.5L9.5 6l4.5 8.5M11.5 19.5l5-9.5 5 9.5z" />
            <path d="M2.5 19.5h9M7.3 10.2l2.2 1.6 1.9-2" />
        </>
    ));
}

export function IconWaves({ size = 16, className, style }: IconProps) {
    return svg(size, className, style, (
        <>
            <path d="M3 8c1.5-1.7 3-1.7 4.5 0s3 1.7 4.5 0 3-1.7 4.5 0 3 1.7 4.5 0M3 13c1.5-1.7 3-1.7 4.5 0s3 1.7 4.5 0 3-1.7 4.5 0 3 1.7 4.5 0M3 18c1.5-1.7 3-1.7 4.5 0s3 1.7 4.5 0 3-1.7 4.5 0 3 1.7 4.5 0" />
        </>
    ));
}

export function IconIsland({ size = 16, className, style }: IconProps) {
    return svg(size, className, style, (
        <>
            <path d="M5 16.5c1.5-2.7 4-4 7-4s5.5 1.3 7 4M12.5 12.5c.3-2.8 0-5-1.5-7" />
            <path d="M11 5.5C9 4 6.8 4.3 5.5 6.3M11 5.5c2.2-1.9 5-1.5 6.5.7M11 5.5c1.8.6 2.8 2 2.9 4M2.5 20c1.6-1.5 3.2-1.5 4.8 0s3.1 1.5 4.7 0 3.2-1.5 4.8 0 3.1 1.5 4.7 0" />
        </>
    ));
}

export function IconCave({ size = 16, className, style }: IconProps) {
    return svg(size, className, style, (
        <>
            <path d="M2.5 20c.5-8 3.5-14.5 8.5-15.5 6-1 9.5 6 10.5 15.5z" />
            <path d="M8 20c0-4.5 1.5-7.5 4-7.5s4 3 4 7.5" />
        </>
    ));
}

export function IconRuins({ size = 16, className, style }: IconProps) {
    return svg(size, className, style, (
        <>
            <path d="M3 20.5h18M4.5 6.5h5M5.5 6.5v14M8.5 6.5v14M4 4.5h6" />
            <path d="M14.5 20.5V12l1.5-1.2 1.5 1.7v8M19.5 20.5v-2.5h2" />
        </>
    ));
}

export function IconTemple({ size = 16, className, style }: IconProps) {
    return svg(size, className, style, (
        <>
            <path d="M3 9.5L12 4l9 5.5zM3.5 20h17M5 17h14M6.5 9.5V17M10.2 9.5V17M13.8 9.5V17M17.5 9.5V17" />
        </>
    ));
}

export function IconPlanet({ size = 16, className, style }: IconProps) {
    return svg(size, className, style, (
        <>
            <circle cx="12" cy="12" r="5.5" />
            <path d="M7.3 14.8c-3 2-5 3.5-4.5 4.4.8 1.3 5.6-.7 10.7-4s8.7-6.8 7.9-8.1c-.6-.9-3.1-.2-6.4 1.3" />
        </>
    ));
}

/** Three dots: "more actions here". */
export function IconMore({ size = 16, className, style }: IconProps) {
    return svg(size, className, style, (
        <>
            <circle cx="5.5" cy="12" r="1.3" fill="currentColor" stroke="none" />
            <circle cx="12" cy="12" r="1.3" fill="currentColor" stroke="none" />
            <circle cx="18.5" cy="12" r="1.3" fill="currentColor" stroke="none" />
        </>
    ));
}

/** A line of events with marks on it. */
export function IconTimeline({ size = 16, className, style }: IconProps) {
    return svg(size, className, style, (
        <>
            <path d="M3 12h18" />
            <circle cx="7" cy="12" r="2" />
            <circle cx="17" cy="12" r="2" />
            <path d="M12 12V6M12 6h5M7 18v-4" />
        </>
    ));
}

/** One editor. */
export function IconSplitNone({ size = 16, className, style }: IconProps) {
    return svg(size, className, style, <rect x="4" y="4" width="16" height="16" rx="2" />);
}

/** Two editors side by side. */
export function IconSplitVertical({ size = 16, className, style }: IconProps) {
    return svg(size, className, style, (
        <>
            <rect x="4" y="4" width="16" height="16" rx="2" />
            <path d="M12 4v16" />
        </>
    ));
}

/** Two editors, one over the other. */
export function IconSplitHorizontal({ size = 16, className, style }: IconProps) {
    return svg(size, className, style, (
        <>
            <rect x="4" y="4" width="16" height="16" rx="2" />
            <path d="M4 12h16" />
        </>
    ));
}
