/// The text box that replaces a cell while it is edited. Enter (or Ctrl+Enter
/// in a multi-line cell) saves, leaving the cell saves, Escape cancels.

import { useRef, useState } from "react";

export function CellInput({
    initial,
    multiline,
    onCommit,
    onCancel,
}: {
    initial: string;
    multiline?: boolean;
    onCommit: (v: string) => void;
    onCancel: () => void;
}) {
    const [value, setValue] = useState(initial);
    const done = useRef(false);
    const commit = () => {
        if (done.current) return;
        done.current = true;
        onCommit(value);
    };
    const keys = (e: React.KeyboardEvent) => {
        if (e.key === "Escape") {
            e.preventDefault();
            done.current = true;
            onCancel();
        } else if (e.key === "Enter" && (!multiline || e.ctrlKey)) {
            e.preventDefault();
            commit();
        }
    };
    const common = {
        autoFocus: true,
        value,
        className: "outliner-input",
        onBlur: commit,
        onKeyDown: keys,
        onClick: (e: React.MouseEvent) => e.stopPropagation(),
        onDoubleClick: (e: React.MouseEvent) => e.stopPropagation(),
    };
    return multiline ? (
        <textarea {...common} rows={3} onChange={(e) => setValue(e.target.value)} />
    ) : (
        <input type="text" {...common} onChange={(e) => setValue(e.target.value)} />
    );
}
