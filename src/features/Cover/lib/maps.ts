/// The maps of the world of the project, to be put on the cover.

import { api } from "../../../shared/ipc";
import { blobToDataUrl, readAsset, readBitmap } from "../../World Map/lib/assets";
import { pngToGround } from "../../World Map/engine/ground/store";
import type { PlaceInfo } from "../../World Map/engine/scene/pins";
import { ownAsset } from "../../World Map/engine/scene/things";
import { themeOf } from "../../World Map/engine/themes";
import type { WorldMap } from "../../World Map/lib/model";
import { openAtlas } from "../../World Map/lib/open";
import { canvasToBlob, drawWholeMap } from "../../World Map/lib/picture";
import { findPlaceType } from "../../Places/lib/placeTypes";

export interface ProjectMaps {
    maps: WorldMap[];
    places: ReadonlyMap<string, PlaceInfo>;
}

export async function readMaps(): Promise<ProjectMaps> {
    const [atlas, places] = await Promise.all([api.getAtlas(), api.listPlaces()]);
    return {
        maps: openAtlas(atlas).maps,
        places: new Map(places.map((p) => [p.id, { title: p.name, type: findPlaceType(p.kind)?.id ?? "", color: p.color }])),
    };
}

export async function drawMap(map: WorldMap, places: ProjectMaps["places"], width: number): Promise<HTMLCanvasElement> {
    const ground = map.ground && !map.backdrop?.alone ? await pngToGround(await readAsset(map.ground), map.width, map.height) : null;
    const wanted = new Set([map.backdrop?.asset, ...map.things.map((x) => ownAsset(x.stamp))].filter((id): id is string => !!id));
    const pictures = new Map(await Promise.all([...wanted].map(async (id) => [id, await readBitmap(id)] as const)));
    const canvas = drawWholeMap(map, ground, { theme: themeOf(map.look.style), pictures, places, language: document.documentElement.lang || "en" }, width);
    pictures.forEach((bitmap) => bitmap.close());
    return canvas;
}

/** Enough for a whole sheet at 300 points per inch. */
const WIDE = 4096;

/** Keeps a picture of the map in the project and returns its id. */
export async function mapAsPicture(map: WorldMap, places: ProjectMaps["places"]): Promise<string> {
    const canvas = await drawMap(map, places, Math.min(WIDE, Math.round((WIDE * map.width) / Math.max(map.width, map.height))));
    const blob = await canvasToBlob(canvas, "image/jpeg");
    return api.addTextImage(await blobToDataUrl(blob));
}
