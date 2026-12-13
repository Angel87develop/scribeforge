/// The catalogue of scene breaks: vector drawings, built by
/// `tools/scene-breaks` into `designs.json`. The compiler draws from the same
/// file (see `src-tauri/src/scene_breaks/`).

import type { Drawing } from "../../shared/ui/artwork";
import catalogue from "./designs.json";

export interface Design extends Drawing {
    /** English; translated when drawn. */
    name: string;
    group: string;
}

export const DESIGNS = catalogue.designs as Design[];
export const GROUPS: { id: string; name: string }[] = catalogue.groups;

const byId = new Map(DESIGNS.map((d) => [d.id, d]));

/** The design with this id; the basic line for an empty or unknown one. */
export function findDesign(id: string | null | undefined): Design {
    return byId.get(id ?? "") ?? DESIGNS[0];
}

/** The id as documents store it: empty for the basic line. */
export function storedId(design: Design): string {
    return design === DESIGNS[0] ? "" : design.id;
}
