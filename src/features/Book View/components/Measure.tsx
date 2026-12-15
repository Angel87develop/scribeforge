/// A number of the design with its unit. What is stored does not change until
/// what is written is a number.

import { useEffect, useState } from "react";

interface Props {
    label: string;
    unit: string;
    value: number;
    min: number;
    max: number;
    step: number;
    /** Decimals that are shown. */
    decimals?: number;
    disabled?: boolean;
    onChange: (value: number) => void;
}

export function Measure({ label, unit, value, min, max, step, decimals = 1, disabled, onChange }: Props) {
    const shown = String(Number(value.toFixed(decimals)));
    const [text, setText] = useState(shown);
    useEffect(() => setText((old) => (Number(old) === Number(shown) ? old : shown)), [shown]);
    return (
        <label className="bk-measure">
            <span>{label}</span>
            <span className="bk-measure-box">
                <input
                    type="number"
                    value={text}
                    min={min}
                    max={max}
                    step={step}
                    disabled={disabled}
                    onChange={(e) => {
                        setText(e.target.value);
                        const n = Number(e.target.value);
                        if (e.target.value.trim() && Number.isFinite(n) && n >= min && n <= max) onChange(n);
                    }}
                    onBlur={() => setText(shown)}
                />
                <i>{unit}</i>
            </span>
        </label>
    );
}
