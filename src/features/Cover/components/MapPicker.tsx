/// The maps of the world of the project, to choose one for the cover.

import { useEffect, useState } from "react";
import { t } from "../../../shared/i18n";
import { drawMap, mapAsPicture, readMaps, type ProjectMaps } from "../lib/maps";
import type { WorldMap } from "../../World Map/lib/model";

interface Props {
    onChoose: (asset: string) => void;
    onError: (message: string) => void;
}

export function MapPicker({ onChoose, onError }: Props) {
    const [all, setAll] = useState<ProjectMaps | null>(null);
    const [busy, setBusy] = useState<string | null>(null);
    useEffect(() => {
        readMaps()
            .then(setAll)
            .catch((e) => onError(String(e)));
    }, []);

    const choose = async (map: WorldMap) => {
        setBusy(map.id);
        try {
            onChoose(await mapAsPicture(map, all!.places));
        } catch (e) {
            onError(String(e));
        }
        setBusy(null);
    };

    if (!all) return <p className="wm-hint">{t("Looking for the maps…")}</p>;
    if (!all.maps.length) return <p className="wm-hint">{t("This project has no maps yet.")}</p>;
    return (
        <ul className="cv-maps">
            {all.maps.map((map) => (
                <li key={map.id}>
                    <button type="button" disabled={busy !== null} onClick={() => void choose(map)}>
                        <MapThumb map={map} places={all.places} />
                        <small>{busy === map.id ? t("Drawing it…") : map.name || t("Map without a name")}</small>
                    </button>
                </li>
            ))}
        </ul>
    );
}

function MapThumb({ map, places }: { map: WorldMap; places: ProjectMaps["places"] }) {
    const [url, setUrl] = useState<string | null>(null);
    useEffect(() => {
        let gone = false;
        drawMap(map, places, 320)
            .then((canvas) => !gone && setUrl(canvas.toDataURL("image/jpeg", 0.85)))
            .catch(() => undefined);
        return () => {
            gone = true;
        };
    }, [map, places]);
    return <span style={{ aspectRatio: `${map.width} / ${map.height}` }}>{url && <img src={url} alt="" draggable={false} />}</span>;
}
