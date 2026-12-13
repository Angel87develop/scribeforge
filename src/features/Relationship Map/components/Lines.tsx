/// The relationships and arrows, under the cards, and their names over them.

import { memo } from "react";
import type { LineStyle } from "../../../shared/ipc";
import { t } from "../../../shared/i18n";
import { curveBetween, type Box } from "../lib/geometry";
import { LABEL_MOST, type Link, type Live } from "../hooks/useScene";

const DASHES: Record<LineStyle, string | undefined> = { "": undefined, solid: undefined, dashed: "7 5", dotted: "0.1 6" };

/** What is pointed out, or null when nothing is. */
type Lit = ReadonlySet<string> | null;

interface Props {
    links: Link[];
    lit: Lit;
    selection: ReadonlySet<string>;
}

const stateOf = (id: string, lit: Lit, selection: ReadonlySet<string>) =>
    `${selection.has(id) ? " selected" : ""}${lit && !lit.has(id) ? " dim" : ""}`;

/** Arrows that only have the default colour take the one of the paper. */
const ink = (color: string) => color || "var(--rm-ink)";

export const Lines = memo(function Lines({ links, lit, selection }: Props) {
    return (
        <svg className="rm-lines" width="1" height="1">
            {links.map(({ id, curve, color, line, mutual }) => (
                <g key={id} className={`rm-line${stateOf(id, lit, selection)}`} data-link={id} style={{ color: ink(color) }}>
                    <path className="rm-line-reach" d={curve.path} />
                    <path className="rm-line-ink" d={curve.path} strokeDasharray={DASHES[line]} />
                    <path className="rm-line-head" d={curve.head} />
                    {mutual && <path className="rm-line-head" d={curve.tail} />}
                </g>
            ))}
        </svg>
    );
});

export const Labels = memo(function Labels({ links, lit, selection, all }: Props & { all: boolean }) {
    return (
        <>
            {links
                .filter((l) => l.text && (all || lit?.has(l.id) || selection.has(l.id)))
                .map(({ id, label, color, text }) => (
                    <div
                        key={id}
                        className={`rm-label${stateOf(id, lit, selection)}`}
                        data-link={id}
                        title={t("Drag to bend the line")}
                        style={{
                            transform: `translate(${label.x}px, ${label.y}px) translate(-50%, -50%)`,
                            maxWidth: LABEL_MOST,
                            color: ink(color),
                        }}
                    >
                        <i />
                        <span>{text}</span>
                    </div>
                ))}
        </>
    );
});

/** The line that follows the pointer while two things are being joined. */
export function JoinLine({ joining, boxes }: { joining: NonNullable<Live["joining"]>; boxes: ReadonlyMap<string, Box> }) {
    const from = boxes.get(joining.from);
    if (!from) return null;
    const to = (joining.target && boxes.get(joining.target)) || { ...joining.at, w: 0, h: 0 };
    const curve = curveBetween(from, to, 0);
    if (!curve) return null;
    return (
        <svg className="rm-lines" width="1" height="1">
            <g className="rm-line joining">
                <path className="rm-line-ink" d={curve.path} strokeDasharray="7 5" />
                <path className="rm-line-head" d={curve.head} />
            </g>
        </svg>
    );
}
