/// The frame of what is picked, with the handles that make it bigger and the
/// one that turns it.

import { toScreen, type Camera } from "../lib/camera";
import type { Handle } from "../lib/move";
import type { CoverItem } from "../lib/model";
import { toSheet, turnOf, type Sheet } from "../lib/sheet";

const CORNERS: Handle[] = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
];
const SIDES: Handle[] = [
    [0, -1],
    [1, 0],
    [0, 1],
    [-1, 0],
];
const CURSORS = ["ew-resize", "nwse-resize", "ns-resize", "nesw-resize"];

/** The arrows that go the way the handle is pulled. */
function cursorOf([x, y]: Handle, turn: number): string {
    const a = (Math.atan2(y, x) * 180) / Math.PI + turn;
    return CURSORS[(((Math.round(a / 45) % 4) + 4) % 4) as 0 | 1 | 2 | 3];
}

interface Props {
    item: CoverItem;
    sheet: Sheet;
    camera: Camera;
    handles: boolean;
    turning: boolean;
}

export function Frame({ item, sheet, camera, handles, turning }: Props) {
    const [x, y] = toScreen(camera, toSheet(sheet, item.panel, [item.x, item.y]));
    const turn = turnOf(sheet, item.panel) + (item.turn ?? 0);
    const [w, h] = [item.w * camera.k, item.h * camera.k];
    // In a small box the handles of the sides would cover it.
    const sides = SIDES.filter(([hx]) => (hx ? h : w) > 34);
    return (
        <g className="cv-frame" transform={`translate(${x} ${y}) rotate(${turn})`}>
            <rect x={-w / 2} y={-h / 2} width={w} height={h} />
            {handles && (
                <>
                    <line y1={-h / 2} y2={-h / 2 - 22} />
                    <circle className="cv-turn" data-handle="turn" cy={-h / 2 - 26} r={6} />
                    {[...sides, ...CORNERS].map(([hx, hy]) => (
                        <g key={`${hx},${hy}`} data-handle={`${hx},${hy}`} style={{ cursor: cursorOf([hx, hy], turn) }} transform={`translate(${(hx * w) / 2} ${(hy * h) / 2})`}>
                            <rect className="cv-reach" x={-10} y={-10} width={20} height={20} />
                            {hx && hy ? <circle r={5} /> : <rect className="cv-side" x={hx ? -3 : -8} y={hx ? -8 : -3} width={hx ? 6 : 16} height={hx ? 16 : 6} rx={3} />}
                        </g>
                    ))}
                </>
            )}
            {turning && (
                <g transform={`rotate(${-turn})`}>
                    <text className="cv-degrees" textAnchor="middle" dy="0.35em">
                        {Math.round(item.turn ?? 0)}°
                    </text>
                </g>
            )}
        </g>
    );
}
