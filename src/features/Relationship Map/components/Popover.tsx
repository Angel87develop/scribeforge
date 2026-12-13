/// A button that opens a small panel beside it. A click outside or Escape
/// closes it.

import { useEffect, useRef, useState, type ReactNode } from "react";

interface Props {
    title: string;
    icon: ReactNode;
    /** Where the panel opens, seen from the button. */
    side: "up" | "down";
    /** Draws the button as pressed even when closed. */
    active?: boolean;
    children: (close: () => void) => ReactNode;
}

export function Popover({ title, icon, side, active, children }: Props) {
    const [open, setOpen] = useState(false);
    const root = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!open) return;
        const onDown = (e: PointerEvent) => {
            if (!root.current?.contains(e.target as Node)) setOpen(false);
        };
        const onKey = (e: KeyboardEvent) => {
            if (e.key !== "Escape") return;
            e.stopImmediatePropagation();
            setOpen(false);
        };
        window.addEventListener("pointerdown", onDown, true);
        window.addEventListener("keydown", onKey, true);
        return () => {
            window.removeEventListener("pointerdown", onDown, true);
            window.removeEventListener("keydown", onKey, true);
        };
    }, [open]);

    return (
        <div className="rm-popover-root" ref={root}>
            <button
                type="button"
                className={`rm-button${active || open ? " active" : ""}`}
                title={title}
                aria-label={title}
                aria-expanded={open}
                onClick={() => setOpen(!open)}
            >
                {icon}
            </button>
            {open && <div className={`rm-popover ${side}`}>{children(() => setOpen(false))}</div>}
        </div>
    );
}
