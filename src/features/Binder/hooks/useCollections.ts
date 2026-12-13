/// The tabs above the binder: the tree, the characters, and the collections.
/// A manual collection lists the documents added to it; a saved search lists
/// whatever matches it now. The last tab used is remembered.

import { useCallback, useEffect, useState } from "react";
import { api, type Collection, type DocumentMetaDto } from "../../../shared/ipc";

const TAB_KEY = "sf.binder.collection";
/** The Characters tab; collections use their id and the tree uses null. */
export const CHARACTERS_TAB = "characters";

export function useCollections(binder: DocumentMetaDto[], onError: (msg: string) => void) {
    const [collections, setCollections] = useState<Collection[]>([]);
    const [activeTab, setActiveTab] = useState<string | null>(() => localStorage.getItem(TAB_KEY));
    const [items, setItems] = useState<DocumentMetaDto[]>([]);
    const active = collections.find((c) => c.id === activeTab) ?? null;

    useEffect(() => {
        api.listCollections()
            .then(setCollections)
            .catch(() => undefined);
    }, []);

    const chooseTab = useCallback((id: string | null) => {
        setActiveTab(id);
        if (id) localStorage.setItem(TAB_KEY, id);
        else localStorage.removeItem(TAB_KEY);
    }, []);

    // Re-evaluate the active collection whenever the binder changes.
    useEffect(() => {
        if (!active) {
            setItems([]);
            return;
        }
        let cancelled = false;
        api.collectionItems(active.id)
            .then((list) => !cancelled && setItems(list))
            .catch((e) => onError(String(e)));
        return () => {
            cancelled = true;
        };
    }, [active, binder, onError]);

    /** Runs a collection command and keeps the list it returns. */
    const collectionAction = useCallback(
        async (p: Promise<Collection[]>) => {
            try {
                setCollections(await p);
            } catch (e) {
                onError(String(e));
            }
        },
        [onError],
    );

    return { collections, setCollections, active, activeTab, chooseTab, items, collectionAction };
}
