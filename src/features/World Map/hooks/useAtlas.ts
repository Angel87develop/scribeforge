/// The maps of the project and the rules of travelling that they share.

import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "../../../shared/ipc";
import type { Atlas, TravelRules, WorldMap } from "../lib/model";
import { openAtlas } from "../lib/open";

interface Options {
    reloadToken: number;
    onChanged: () => void;
    onError: (message: string) => void;
}

export function useAtlas({ reloadToken, onChanged, onError }: Options) {
    /** Null until read. */
    const [atlas, setAtlas] = useState<Atlas | null>(null);
    /** Grows each time the maps are read: an open one is out of date. */
    const [turn, setTurn] = useState(0);
    const callbacks = useRef({ onChanged, onError });
    callbacks.current = { onChanged, onError };

    useEffect(() => {
        let gone = false;
        api.getAtlas()
            .then((raw) => {
                if (gone) return;
                setAtlas(openAtlas(raw));
                setTurn((n) => n + 1);
            })
            .catch((e) => callbacks.current.onError(String(e)));
        return () => {
            gone = true;
        };
    }, [reloadToken]);

    /** A map that was already stored. */
    const keep = useCallback((map: WorldMap) => {
        setAtlas((old) => old && { ...old, maps: old.maps.some((m) => m.id === map.id) ? old.maps.map((m) => (m.id === map.id ? map : m)) : [...old.maps, map] });
        callbacks.current.onChanged();
    }, []);

    const run = useCallback(async (work: Promise<void>, next: (old: Atlas) => Atlas) => {
        try {
            await work;
            setAtlas((old) => old && next(old));
            callbacks.current.onChanged();
        } catch (e) {
            callbacks.current.onError(String(e));
        }
    }, []);
    const remove = useCallback((id: string) => run(api.deleteWorldMap(id), (old) => ({ ...old, maps: old.maps.filter((m) => m.id !== id) })), [run]);
    const setRules = useCallback((rules: TravelRules) => run(api.saveTravelRules(rules), (old) => ({ ...old, ...rules })), [run]);

    return { atlas, turn, keep, remove, setRules };
}
