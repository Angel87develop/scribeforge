/// Every map of the project.

import { useEffect, useRef, useState } from "react";
import { t, tn } from "../../../shared/i18n";
import { IconClose, IconPlus, IconTrash } from "../../../shared/ui/Icons";
import { pngToGround } from "../engine/ground/store";
import type { PlaceInfo } from "../engine/scene/pins";
import { ownAsset } from "../engine/scene/things";
import { themeOf } from "../engine/themes";
import { readAsset, readBitmap } from "../lib/assets";
import { shortNumber } from "../lib/distance";
import type { WorldMap } from "../lib/model";
import { drawWholeMap } from "../lib/picture";

const WIDTH = 640;
/** Small pictures already drawn; a map that changes is another object. */
const drawn = new WeakMap<WorldMap, string>();
let queue: Promise<void> = Promise.resolve();

/** One after another, so the window answers in between. */
function thumbnail(map: WorldMap, places: ReadonlyMap<string, PlaceInfo>): Promise<string> {
    const had = drawn.get(map);
    if (had) return Promise.resolve(had);
    const work = queue.then(async () => {
        const ground = map.ground && !map.backdrop?.alone ? await pngToGround(await readAsset(map.ground), map.width, map.height) : null;
        const wanted = new Set([map.backdrop?.asset, ...map.things.map((x) => ownAsset(x.stamp))].filter((id): id is string => !!id));
        const pictures = new Map(await Promise.all([...wanted].map(async (id) => [id, await readBitmap(id)] as const)));
        const url = drawWholeMap(map, ground, { theme: themeOf(map.look.style), pictures, places, language: "en" }, WIDTH).toDataURL("image/jpeg", 0.86);
        pictures.forEach((bitmap) => bitmap.close());
        drawn.set(map, url);
        return url;
    });
    queue = work.then(
        () => undefined,
        () => undefined,
    );
    return work;
}

function Card({ map, places, language, editable, onOpen, onDelete }: { map: WorldMap; places: ReadonlyMap<string, PlaceInfo>; language: string; editable: boolean; onOpen: () => void; onDelete: () => void }) {
    const [url, setUrl] = useState(() => drawn.get(map) ?? null);
    const [asking, setAsking] = useState(false);
    const latest = useRef(places);
    latest.current = places;
    useEffect(() => {
        let gone = false;
        thumbnail(map, latest.current)
            .then((made) => !gone && setUrl(made))
            .catch(() => undefined);
        return () => {
            gone = true;
        };
    }, [map]);
    const inside = map.place && places.get(map.place);
    return (
        <li className="wm-card">
            <button type="button" className="wm-card-open" onClick={onOpen}>
                <span className="wm-card-sheet" style={{ aspectRatio: `${map.width} / ${Math.min(map.height, map.width)}` }}>
                    {url && <img src={url} alt="" />}
                </span>
                <b>{map.name || t("Map without a name")}</b>
                <small>
                    {inside ? t("Inside of {place}", { place: inside.title }) : map.across ? `${shortNumber(map.across, language)} ${map.unit}` : ""}
                    {map.pins.length > 0 && <> · {tn(map.pins.length, "{n} place", "{n} places")}</>}
                    {map.journeys.length > 0 && <> · {tn(map.journeys.length, "{n} journey", "{n} journeys")}</>}
                </small>
            </button>
            {editable &&
                (asking ? (
                    <div className="wm-ask" role="alertdialog">
                        <p>{t("Delete this map? It cannot be undone.")}</p>
                        <button type="button" onClick={() => setAsking(false)}>
                            {t("Keep it")}
                        </button>
                        <button type="button" className="danger" onClick={onDelete}>
                            {t("Delete")}
                        </button>
                    </div>
                ) : (
                    <button type="button" className="wm-icon wm-card-delete" title={t("Delete map")} aria-label={t("Delete map")} onClick={() => setAsking(true)}>
                        <IconTrash size={15} />
                    </button>
                ))}
        </li>
    );
}

interface Props {
    maps: readonly WorldMap[];
    places: ReadonlyMap<string, PlaceInfo>;
    language: string;
    editable: boolean;
    onOpen: (map: WorldMap) => void;
    onNew: () => void;
    onDelete: (id: string) => void;
    onClose: () => void;
}

export function Gallery({ maps, places, language, editable, onOpen, onNew, onDelete, onClose }: Props) {
    return (
        <div className="wm-gallery">
            <header>
                <button type="button" className="rm-float rm-back" onClick={onClose}>
                    <IconClose size={13} /> {t("Close")}
                </button>
                <h1>{t("Maps of the world")}</h1>
                {editable && (
                    <button type="button" className="primary" onClick={onNew}>
                        <IconPlus size={14} /> {t("New map")}
                    </button>
                )}
            </header>
            <ul>
                {maps.map((map) => (
                    <Card key={map.id} map={map} places={places} language={language} editable={editable} onOpen={() => onOpen(map)} onDelete={() => onDelete(map.id)} />
                ))}
            </ul>
            {!maps.length && <p className="wm-none">{t("This project has no maps yet.")}</p>}
        </div>
    );
}
