/// What a stamp is: something that stands on the map and that the pen draws.

import type { Pen, Stuff } from "../pen";

export type StampGroup = "relief" | "trees" | "towns" | "landmarks" | "fields" | "sea" | "modern" | "signs";

export interface Stamp {
    /** Kept in the project: never change one. */
    id: string;
    /** English; translated when shown. */
    name: string;
    group: StampGroup;
    /** Width on the map when it is added. */
    size: number;
    /** What the drawing takes, in its own measure: left, top, right, bottom. */
    box: readonly [number, number, number, number];
    /** What the colour chosen by the user paints. */
    main?: readonly Stuff[];
    /** It lies on the ground, so it goes under what stands. */
    lying?: boolean;
    /** It belongs in the water. */
    wet?: boolean;
    /** It is seldom wanted turned or mirrored, as a compass. */
    still?: boolean;
    draw: (p: Pen) => void;
}
