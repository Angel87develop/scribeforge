/// The lines of the tree: who is with whom, who comes from whom, and the ties
/// that are known without knowing how.

import { memo } from "react";
import type { Drawing } from "../lib/drawing";
import type { Bond } from "../lib/words";

interface Props {
    drawing: Drawing;
    /** The line or the couple selected. */
    selected: string | null;
    /** Its lines stand out. */
    lit: string | null;
    onSelect: (is: "couple" | "family" | "loose", id: string) => void;
}

/** The sign of a couple, around its middle. */
export function BondSign({ bond }: { bond: Bond | null }) {
    switch (bond) {
        case "married":
            return (
                <>
                    <circle cx="-3.6" r="5.6" />
                    <circle cx="3.6" r="5.6" />
                </>
            );
        case "betrothed":
            return (
                <>
                    <circle cy="1.6" r="5.4" />
                    <path d="M-2.4 -5.8L0 -8.6L2.4 -5.8L0 -3.6Z" className="full" />
                </>
            );
        case "former":
            return (
                <>
                    <circle cx="-5" r="4.6" />
                    <circle cx="5" r="4.6" />
                    <path d="M-2.6 6.6L2.6 -6.6" />
                </>
            );
        case "partner":
        case "lover":
            return <path className={bond === "partner" ? "full" : undefined} d="M0 6.4C-9 0.6 -7.4 -6 -3.6 -6C-1.6 -6 -0.4 -4.8 0 -3.6C0.4 -4.8 1.6 -6 3.6 -6C7.4 -6 9 0.6 0 6.4Z" />;
        default:
            return <circle r="3" className="full" />;
    }
}

export const TreeLines = memo(function TreeLines({ drawing, selected, lit, onSelect }: Props) {
    const state = (id: string, people: readonly string[]) => `${id === selected ? " selected" : ""}${lit && people.includes(lit) ? " lit" : ""}`;
    return (
        <>
            <svg className="rm-lines ft-lines" width="1" height="1">
                {drawing.descents.map((d) => (
                    <g key={d.id} className={`ft-line descent ${d.nature}${state(d.id, d.people)}`} onClick={() => onSelect("family", d.id)}>
                        <path className="rm-line-reach" d={d.path} />
                        <path className="ink" d={d.path} />
                    </g>
                ))}
                {drawing.couples.map((c) => (
                    <g key={c.id} className={`ft-line couple ${c.bond ?? "parents"}${state(c.id, [c.a, c.b])}`} onClick={() => onSelect("couple", c.id)}>
                        <path className="rm-line-reach" d={c.path} />
                        <path className="ink" d={c.path} />
                        <g className="sign" transform={`translate(${c.at.x} ${c.at.y})`}>
                            <circle className="base" r="12.5" />
                            <BondSign bond={c.bond} />
                        </g>
                    </g>
                ))}
                {drawing.loose.map((l) => (
                    <g key={l.id} className={`ft-line loose${state(l.id, l.people)}`} onClick={() => onSelect("loose", l.id)}>
                        <path className="rm-line-reach" d={l.path} />
                        <path className="ink" d={l.path} />
                    </g>
                ))}
            </svg>
            {drawing.loose.map((l) => (
                <button
                    key={l.id}
                    type="button"
                    tabIndex={-1}
                    className={`ft-loose${state(l.id, l.people)}`}
                    style={{ transform: `translate(${l.at.x}px, ${l.at.y}px) translate(-50%, -50%)` }}
                    onClick={() => onSelect("loose", l.id)}
                >
                    {l.label || "?"}
                </button>
            ))}
        </>
    );
});
