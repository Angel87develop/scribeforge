/// A text box that replaces a binder row's title while it is renamed.
/// Enter or leaving the box commits; Escape cancels.

import { useState } from "react";

export function InlineRename({
    initial,
    onCommit,
    onCancel,
}: {
    initial: string;
    onCommit: (title: string) => void;
    onCancel: () => void;
}) {
    const [value, setValue] = useState(initial);
    return (
        <input
            className="binder-rename-input"
            value={value}
            autoFocus
            onChange={(e) => setValue(e.target.value)}
            onBlur={() => value.trim() && onCommit(value.trim())}
            onKeyDown={(e) => {
                if (e.key === "Enter") {
                    e.preventDefault();
                    if (value.trim()) onCommit(value.trim());
                    else onCancel();
                } else if (e.key === "Escape") {
                    e.preventDefault();
                    onCancel();
                }
            }}
            onClick={(e) => e.stopPropagation()}
        />
    );
}
