/// The cover of the project while it is being drawn: what it is made of, what
/// was done and undone, and how it is kept.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api } from "../../../shared/ipc";
import { beforeLeaving } from "../../../shared/leaving";
import { picturesOf } from "../engine/paint";
import { keepFront, namesOf } from "../lib/front";
import { fitTo, round, type BookNames, type Cover } from "../lib/model";
import { sheetOf, type Sheet } from "../lib/sheet";
import { useHistory } from "./useHistory";
import { usePictures } from "./usePictures";

export interface CoverDeps {
    project: { name: string; author: string | null };
    readOnly: boolean;
    reloadToken: number;
    /** Waits for the text that is on its way to the project. */
    settled: () => Promise<void>;
    /** The project has something to save. */
    onChanged: () => void;
    onError: (message: string) => void;
}

/** What the cover goes around. */
export interface Inside {
    width: number;
    height: number;
    pages: number;
    names: BookNames;
}

const MM = 25.4 / 72;
const PAUSE = 350;

export function useCover({ project, readOnly, reloadToken, settled, onChanged, onError }: CoverDeps) {
    const history = useHistory<Cover | null>(null);
    const { value: cover, now, change: step, start } = history;
    /** Null until the pages are laid out. */
    const [inside, setInside] = useState<Inside | null>(null);
    const calls = useRef({ project, readOnly, settled, onChanged, onError });
    calls.current = { project, readOnly, settled, onChanged, onError };

    useEffect(() => {
        let gone = false;
        (async () => {
            await calls.current.settled();
            const [stored, book, pages] = await Promise.all([api.getCover(), api.getBook(), api.layOutBook()]);
            if (gone) return;
            const size = { width: round(pages.width * MM, 1), height: round(pages.height * MM, 1) };
            start(stored && fitTo(stored, size.width, size.height));
            setInside({ ...size, pages: pages.pages.length, names: namesOf(book, calls.current.project) });
        })().catch((e) => !gone && calls.current.onError(String(e)));
        return () => {
            gone = true;
        };
    }, [reloadToken, start]);

    const ids = useMemo(() => (cover ? picturesOf(cover) : []), [cover]);
    const pictures = usePictures(ids, onError);
    const sheet = useMemo<Sheet | null>(() => cover && inside && sheetOf(cover, inside.pages), [cover, inside]);

    // ---- Keep it -----------------------------------------------------------

    const latest = useRef({ inside, pictures });
    latest.current = { inside, pictures };
    const timer = useRef<number | null>(null);
    /** The picture for the e-book is older than the cover. */
    const oldFront = useRef(false);
    const write = useCallback(async () => {
        if (timer.current === null) return;
        window.clearTimeout(timer.current);
        timer.current = null;
        oldFront.current = true;
        try {
            await api.saveCover(now.current.now);
            calls.current.onChanged();
        } catch (e) {
            calls.current.onError(String(e));
        }
    }, [now]);
    /** Everything, with the picture of the front. */
    const store = useCallback(async () => {
        await write();
        const { now: made } = now.current;
        const { inside: around, pictures: ready } = latest.current;
        if (!oldFront.current || !made || !around) return;
        oldFront.current = false;
        try {
            await keepFront(made, around.names, ready);
        } catch (e) {
            calls.current.onError(String(e));
        }
    }, [write, now]);
    const later = useCallback(() => {
        if (timer.current !== null) window.clearTimeout(timer.current);
        timer.current = window.setTimeout(() => void write(), PAUSE);
    }, [write]);
    useEffect(() => {
        const forget = beforeLeaving(store);
        return () => {
            forget();
            void store();
        };
    }, [store]);

    // ---- Change it ---------------------------------------------------------

    const change = useCallback(
        (next: Cover | null | ((old: Cover) => Cover), key?: string) => {
            if (calls.current.readOnly) return;
            const old = now.current.now;
            const made = typeof next === "function" ? old && next(old) : next;
            if (made === old) return;
            step(made, key);
            later();
        },
        [now, step, later],
    );
    const undo = useCallback(() => !calls.current.readOnly && history.undo() && later(), [history.undo, later]);
    const redo = useCallback(() => !calls.current.readOnly && history.redo() && later(), [history.redo, later]);

    return { cover, inside, sheet, pictures, change, undo, redo, canUndo: history.canUndo, canRedo: history.canRedo, store };
}

export type CoverState = ReturnType<typeof useCover>;
export type ChangeCover = CoverState["change"];
