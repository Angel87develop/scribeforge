/// Every stamp of the map, by group.

import { FIELDS, SEA } from "./fields";
import { LANDMARKS } from "./landmarks";
import { MODERN } from "./modern";
import { RELIEF } from "./relief";
import { SIGNS } from "./signs";
import type { Stamp, StampGroup } from "./stamp";
import { TOWNS } from "./towns";
import { TREES } from "./trees";

export const STAMPS: Stamp[] = [...RELIEF, ...TREES, ...TOWNS, ...LANDMARKS, ...FIELDS, ...SEA, ...MODERN, ...SIGNS];

const BY_ID = new Map(STAMPS.map((stamp) => [stamp.id, stamp]));

export const stampOf = (id: string): Stamp | undefined => BY_ID.get(id);

/** English names; shown with `t()`. */
export const GROUPS: { id: StampGroup; name: string }[] = [
    { id: "relief", name: "Relief" },
    { id: "trees", name: "Plants" },
    { id: "towns", name: "Settlements" },
    { id: "landmarks", name: "Landmarks" },
    { id: "fields", name: "Countryside" },
    { id: "sea", name: "Sea" },
    { id: "modern", name: "Modern" },
    { id: "signs", name: "Signs" },
];

export type { Stamp, StampGroup };
