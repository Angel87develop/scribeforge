/// Places: their names, colours, pictures and types.
///
/// Mirrors `src-tauri/src/commands/places.rs`.

import { invoke } from "@tauri-apps/api/core";
import type { Portrait, PortraitChange } from "./characters";

export interface PlaceDto {
    /** Id of the place's sheet document. */
    id: string;
    name: string;
    color: string;
    picture: Portrait | null;
    /** "city", "forest", "house"…; empty for none. */
    kind: string;
}

export interface UpdatePlaceArgs extends PortraitChange {
    id: string;
    name?: string;
    color?: string;
    kind?: string;
}

export const placeApi = {
    listPlaces: (): Promise<PlaceDto[]> => invoke("list_places"),
    updatePlace: (args: UpdatePlaceArgs): Promise<PlaceDto[]> => invoke("update_place", { args }),
};
