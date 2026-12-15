/// An open map in the interface.

import { createContext, useContext, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { pngToGround } from "../engine/ground/store";
import { Ground } from "../engine/ground/raster";
import { MapEditor } from "../editor/MapEditor";
import { Saving } from "../editor/saving";
import { readAsset, readBitmap } from "../lib/assets";
import type { WorldMap } from "../lib/model";

/** Draws again when the map, the selection or a tool changes. */
export function useChanges(editor: MapEditor): MapEditor {
    useSyncExternalStore(editor.subscribe, editor.snapshot);
    return editor;
}

const Open = createContext<MapEditor | null>(null);
export const EditorProvider = Open.Provider;

/** The open map, for its panels. */
export function useEditor(): MapEditor {
    return useChanges(useContext(Open)!);
}

interface Options {
    map: WorldMap;
    /** Of a map that was just made. */
    ground: Ground | null;
    readOnly: boolean;
    onSaved: (map: WorldMap) => void;
    onError: (message: string) => void;
}

/** Reads the ground of a map and opens it. Null until it is ready. */
export function useOpenMap({ map, ground, readOnly, onSaved, onError }: Options) {
    const [open, setOpen] = useState<{ editor: MapEditor; saving: Saving | null } | null>(null);
    const callbacks = useRef({ onSaved, onError });
    callbacks.current = { onSaved, onError };

    useEffect(() => {
        let gone = false;
        let saving: Saving | null = null;
        void (async () => {
            let earth = ground;
            if (!earth && map.ground) {
                try {
                    earth = await pngToGround(await readAsset(map.ground), map.width, map.height);
                } catch (e) {
                    callbacks.current.onError(String(e));
                }
            }
            if (gone) return;
            // Without its ground it could be read but not written, or what is
            // in the file would be lost.
            const broken = !earth && !!map.ground;
            const editor = new MapEditor(map, earth ?? new Ground(map.width, map.height), readOnly || broken);
            if (!editor.readOnly) saving = new Saving(editor, !!ground, (kept) => callbacks.current.onSaved(kept), (e) => callbacks.current.onError(e));
            setOpen({ editor, saving });
        })();
        return () => {
            gone = true;
            void saving?.flush();
        };
        // A map is opened once: its changes live in the editor.
    }, [map.id]); // eslint-disable-line react-hooks/exhaustive-deps

    return open;
}

/** Reads the pictures that a map uses. */
export function usePictures(editor: MapEditor, onError: (message: string) => void) {
    const { map } = useChanges(editor);
    const wanted = [map.backdrop?.asset, ...map.own.map((own) => own.asset)].filter((id): id is string => !!id).join(" ");
    const asked = useRef(new Set<string>());
    useEffect(() => {
        for (const id of wanted.split(" ").filter(Boolean)) {
            if (asked.current.has(id) || editor.pictures.has(id)) continue;
            asked.current.add(id);
            readBitmap(id)
                .then((bitmap) => {
                    editor.pictures.set(id, bitmap);
                    editor.redrawScene();
                    editor.tell();
                })
                .catch((e) => onError(String(e)));
        }
    }, [editor, wanted, onError]);
}
