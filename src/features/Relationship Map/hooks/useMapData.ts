/// The map and the relationships of the open project: loading them, changing
/// them with undo, and saving them shortly after each change.

import { useCallback, useEffect, useRef, useState, type MutableRefObject } from "react";
import { api, type MapAbout, type RelationshipMapDto } from "../../../shared/ipc";

type Update = (data: RelationshipMapDto) => RelationshipMapDto;

const SAVE_MS = 400;
/** Changes of the same thing within this time are one step of undo. */
const GROUP_MS = 1500;
const MAX_STEPS = 200;

export interface MapData {
    /** Null until loaded. */
    data: RelationshipMapDto | null;
    /** The latest data, for what runs outside a render. */
    current: MutableRefObject<RelationshipMapDto | null>;
    /** Change something. With a `group`, changes of that group that follow
     *  each other (typing, a slider) are undone together. */
    change: (update: Update, group?: string) => void;
    /** Change something that is not worth undoing. */
    settle: (update: Update) => void;
    undo: () => void;
    redo: () => void;
    canUndo: boolean;
    canRedo: boolean;
    /** Save what is pending and wait for it. */
    flush: () => Promise<void>;
}

interface Options {
    about: MapAbout;
    readOnly: boolean;
    /** Bumped when the project is replaced by another version. */
    reloadToken: number;
    onSaved: () => void;
    onError: (message: string) => void;
}

export function useMapData({ about, readOnly, reloadToken, onSaved, onError }: Options): MapData {
    const [data, setData] = useState<RelationshipMapDto | null>(null);
    const [steps, setSteps] = useState({ undo: 0, redo: 0 });
    const current = useRef<RelationshipMapDto | null>(null);
    const past = useRef<RelationshipMapDto[]>([]);
    const future = useRef<RelationshipMapDto[]>([]);
    const last = useRef({ group: "", time: 0 });
    const timer = useRef(0);
    const saving = useRef<Promise<void>>(Promise.resolve());
    const callbacks = useRef({ onSaved, onError });
    callbacks.current = { onSaved, onError };

    const flush = useCallback((): Promise<void> => {
        if (timer.current && current.current) {
            window.clearTimeout(timer.current);
            timer.current = 0;
            const now = current.current;
            saving.current = saving.current.then(async () => {
                try {
                    await api.saveRelationshipMap(about, now);
                    callbacks.current.onSaved();
                } catch (e) {
                    callbacks.current.onError(String(e));
                }
            });
        }
        return saving.current;
    }, [about]);

    const show = useCallback(
        (next: RelationshipMapDto) => {
            current.current = next;
            setData(next);
            setSteps({ undo: past.current.length, redo: future.current.length });
            if (readOnly) return;
            window.clearTimeout(timer.current);
            timer.current = window.setTimeout(() => void flush(), SAVE_MS);
        },
        [readOnly, flush],
    );

    useEffect(() => {
        let cancelled = false;
        api.getRelationshipMap(about)
            .then((loaded) => {
                if (cancelled) return;
                window.clearTimeout(timer.current);
                timer.current = 0;
                past.current = [];
                future.current = [];
                current.current = loaded;
                setData(loaded);
                setSteps({ undo: 0, redo: 0 });
            })
            .catch((e) => callbacks.current.onError(String(e)));
        return () => {
            cancelled = true;
        };
    }, [about, reloadToken]);

    // Nothing is lost when the map or the window is closed.
    useEffect(() => {
        const save = () => void flush();
        window.addEventListener("pagehide", save);
        return () => {
            window.removeEventListener("pagehide", save);
            save();
        };
    }, [flush]);

    const change = useCallback(
        (update: Update, group = "") => {
            const before = current.current;
            if (!before || readOnly) return;
            const next = update(before);
            if (next === before) return;
            const now = Date.now();
            const same = group !== "" && group === last.current.group && now - last.current.time < GROUP_MS;
            last.current = { group, time: now };
            if (!same) past.current = [...past.current.slice(1 - MAX_STEPS), before];
            future.current = [];
            show(next);
        },
        [readOnly, show],
    );

    const settle = useCallback(
        (update: Update) => {
            const before = current.current;
            if (!before) return;
            const next = update(before);
            if (next !== before) show(next);
        },
        [show],
    );

    const step = useCallback(
        (from: MutableRefObject<RelationshipMapDto[]>, to: MutableRefObject<RelationshipMapDto[]>) => {
            const next = from.current.pop();
            if (!next || !current.current) return;
            to.current.push(current.current);
            last.current = { group: "", time: 0 };
            show(next);
        },
        [show],
    );
    const undo = useCallback(() => step(past, future), [step]);
    const redo = useCallback(() => step(future, past), [step]);

    return { data, current, change, settle, undo, redo, canUndo: steps.undo > 0, canRedo: steps.redo > 0, flush };
}
