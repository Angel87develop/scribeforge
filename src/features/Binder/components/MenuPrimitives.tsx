/// The pieces every context menu is built from: items, separators and the
/// flyout that opens a nested menu on hover.

import { useEffect, useRef, useState } from "react";
import { IconChevronRight } from "../../../shared/ui/Icons";

export function MenuItem({
    label,
    icon,
    checked,
    onClick,
}: {
    label: string;
    icon?: React.ReactNode;
    checked?: boolean;
    onClick: () => void;
}) {
    return (
        <button className={`ctx-item${checked ? " checked" : ""}`} onClick={onClick}>
            {icon && <span className="ctx-item-icon">{icon}</span>}
            <span>{label}</span>
        </button>
    );
}

export function MenuSep() {
    return <div className="ctx-sep" />;
}

/// Menu item that opens a nested menu to its right on hover. The nested menu
/// is `position: fixed` (so a scrolling parent never clips it) but stays a
/// DOM child of the item, so moving the pointer into it keeps it open.
export function Flyout({
    label,
    icon,
    children,
}: {
    label: string;
    icon?: React.ReactNode;
    children: React.ReactNode;
}) {
    const rowRef = useRef<HTMLDivElement>(null);
    const menuRef = useRef<HTMLDivElement>(null);
    const closeTimer = useRef<number | null>(null);
    const [pos, setPos] = useState<{ left: number; top: number } | null>(null);

    const cancelClose = () => {
        if (closeTimer.current !== null) {
            window.clearTimeout(closeTimer.current);
            closeTimer.current = null;
        }
    };
    useEffect(() => cancelClose, []);

    function open() {
        cancelClose();
        const rect = rowRef.current?.getBoundingClientRect();
        if (rect) setPos({ left: rect.right - 2, top: rect.top - 5 });
    }

    // Once rendered, keep the nested menu inside the viewport.
    useEffect(() => {
        const el = menuRef.current;
        const row = rowRef.current?.getBoundingClientRect();
        if (!el || !pos || !row) return;
        const r = el.getBoundingClientRect();
        let { left, top } = pos;
        if (r.right > window.innerWidth - 4) left = Math.max(4, row.left - r.width + 2);
        if (r.bottom > window.innerHeight - 4) top = Math.max(4, window.innerHeight - r.height - 4);
        if (left !== pos.left || top !== pos.top) setPos({ left, top });
    }, [pos]);

    return (
        <div
            ref={rowRef}
            className={`ctx-flyout${pos ? " open" : ""}`}
            onMouseEnter={open}
            onMouseLeave={() => {
                cancelClose();
                closeTimer.current = window.setTimeout(() => setPos(null), 180);
            }}
        >
            <button className="ctx-item" onClick={open}>
                <span className="ctx-item-icon">{icon}</span>
                <span>{label}</span>
                <IconChevronRight size={12} className="ctx-item-arrow" />
            </button>
            {pos && (
                <div ref={menuRef} className="ctx-menu ctx-submenu" style={{ left: pos.left, top: pos.top }}>
                    {children}
                </div>
            )}
        </div>
    );
}
