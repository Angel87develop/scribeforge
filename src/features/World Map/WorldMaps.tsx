/// The maps of the world of the story: the gallery, a new one, or the one that
/// is open with its tools (`components/MapDesk.tsx`). It covers the workspace.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api, type TimelineEvent } from "../../shared/ipc";
import { getLanguage, t } from "../../shared/i18n";
import { useCharacters } from "../Characters/characters";
import { usePlaces } from "../Places/hooks/usePlaces";
import { findPlaceType } from "../Places/lib/placeTypes";
import { useNotice } from "../Relationship Map/hooks/useNotice";
import type { MapProps } from "../Relationship Map/StoryMap";
import { Gallery } from "./components/Gallery";
import { MapDesk } from "./components/MapDesk";
import { NewMap } from "./components/NewMap";
import { StoryContext, type Story } from "./components/story";
import { TravelRules } from "./components/TravelRules";
import type { Ground } from "./engine/ground/raster";
import type { PlaceInfo } from "./engine/scene/pins";
import { useAtlas } from "./hooks/useAtlas";
import type { WorldMap } from "./lib/model";
import { checkStory } from "./lib/travel";
import "../Relationship Map/relationship-map.css";
import "./world-map.css";
import "./world-map-pages.css";

interface Props extends MapProps {
    /** Read the binder again. */
    onRefresh: () => Promise<void>;
}

/** `new` is the screen where a map begins. */
type Page = { at: "gallery" } | { at: "new" } | { at: "map"; id: string; focus: string | null };

export function WorldMaps({ project, binder, focus, readOnly, reloadToken, flushRef, error, onChanged, onSave, onClose, onError, onRefresh }: Props) {
    const { notice, say } = useNotice(error);
    const { atlas, turn, keep, remove, setRules } = useAtlas({ reloadToken, onChanged, onError });
    const { places, add } = usePlaces({ binder, onRefresh, onError });
    const { characters } = useCharacters();
    const [events, setEvents] = useState<TimelineEvent[]>([]);
    const [page, setPage] = useState<Page | null>(null);
    const [rulesOpen, setRulesOpen] = useState(false);
    /** A map that was just made, until it is stored. */
    const fresh = useRef<{ map: WorldMap; ground: Ground } | null>(null);
    const remembered = `sf.world.last.${project.project_id}`;

    useEffect(() => {
        api.getTimeline()
            .then(setEvents)
            .catch((e) => onError(String(e)));
    }, [reloadToken, onError]);

    // The first time: the map that shows the place that was asked for, or the
    // last one that was open.
    useEffect(() => {
        if (!atlas || page) return;
        const { maps } = atlas;
        if (!maps.length) return setPage(readOnly ? { at: "gallery" } : { at: "new" });
        const last = maps.find((m) => m.id === localStorage.getItem(remembered));
        const shows = (m: WorldMap | undefined) => !!focus && !!m?.pins.some((p) => p.place === focus);
        const found = shows(last) ? last : (maps.find(shows) ?? (focus ? maps.find((m) => m.place === focus) : undefined) ?? last ?? (maps.length === 1 ? maps[0] : undefined));
        setPage(found ? { at: "map", id: found.id, focus } : { at: "gallery" });
    }, [atlas, page, focus, readOnly, remembered]);

    const infos = useMemo(() => new Map((places ?? []).map((p): [string, PlaceInfo] => [p.id, { title: p.name, type: findPlaceType(p.kind)?.id ?? "", color: p.color }])), [places]);

    const open = (id: string) => {
        localStorage.setItem(remembered, id);
        setPage({ at: "map", id, focus: null });
    };
    const leave = async (next: () => void) => {
        await flushRef.current?.();
        fresh.current = null;
        next();
    };

    const cancel = () => (page?.at === "new" && atlas?.maps.length ? setPage({ at: "gallery" }) : onClose(false));
    // An open map has its own keys.
    const idle = page !== null && page.at !== "map";
    const latestCancel = useRef(cancel);
    latestCancel.current = cancel;
    useEffect(() => {
        if (!idle) return;
        const onKey = (e: KeyboardEvent) => {
            const closing = (e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === "a";
            if (e.key !== "Escape" && !closing) return;
            e.preventDefault();
            latestCancel.current();
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [idle]);

    const openRules = useCallback(() => setRulesOpen(true), []);
    const latestAdd = useRef(add);
    latestAdd.current = add;
    const story = useMemo((): Story | null => {
        if (!atlas) return null;
        const { maps, modes, usual, calendar } = atlas;
        const rules = { modes, usual, calendar };
        return { maps, places: places ?? [], characters: characters ?? [], events, rules, openRules, troubles: checkStory(maps, events, rules), addPlace: (name) => latestAdd.current(name) };
    }, [atlas, places, characters, events, openRules]);

    const made = page?.at === "map" && fresh.current?.map.id === page.id ? fresh.current : null;
    const map = page?.at === "map" ? (made?.map ?? atlas?.maps.find((m) => m.id === page.id)) : undefined;

    return (
        <div className="rm-root wm-root" role="dialog" aria-label={t("Maps of the world")}>
            {story && page && (
                <StoryContext.Provider value={story}>
                    {page.at === "new" && (
                        <NewMap
                            onError={say}
                            onCancel={cancel}
                            onMade={(map, ground) => {
                                fresh.current = { map, ground };
                                open(map.id);
                            }}
                        />
                    )}
                    {page.at === "map" && map && (
                        <MapDesk
                            key={`${map.id} ${turn}`}
                            map={map}
                            ground={made?.ground ?? null}
                            focus={page.focus}
                            readOnly={readOnly}
                            places={infos}
                            flushRef={flushRef}
                            say={say}
                            onSaved={keep}
                            onSave={async () => {
                                await flushRef.current?.();
                                if (await onSave()) say(t("Saved"));
                            }}
                            onClose={() => void leave(() => onClose(false))}
                            onMaps={() => void leave(() => setPage({ at: "gallery" }))}
                            onPlace={(place) =>
                                void leave(() => {
                                    const inside = story.maps.find((m) => m.place === place && m.id !== map.id);
                                    if (inside) open(inside.id);
                                    else onClose(false, place);
                                })
                            }
                        />
                    )}
                    {(page.at === "gallery" || (page.at === "map" && !map)) && (
                        <Gallery
                            maps={story.maps}
                            places={infos}
                            language={getLanguage()}
                            editable={!readOnly}
                            onOpen={(m) => open(m.id)}
                            onNew={() => setPage({ at: "new" })}
                            onDelete={(id) => void remove(id)}
                            onClose={() => onClose(false)}
                        />
                    )}
                    {rulesOpen && <TravelRules rules={story.rules} readOnly={readOnly} onSave={(rules) => void setRules(rules)} onClose={() => setRulesOpen(false)} />}
                </StoryContext.Provider>
            )}
            {notice && (
                <div className="rm-notice" role="status">
                    {notice}
                </div>
            )}
        </div>
    );
}
