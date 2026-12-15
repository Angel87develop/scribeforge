/// The editable fields of one index card: its own title (never the document
/// title) and its synopsis. The synopsis is saved a moment after typing stops
/// and when the field loses focus.

import { useCallback, useEffect, useRef, useState } from "react";
import { api, type DocumentMetaDto } from "../../../shared/ipc";
import { beforeLeaving } from "../../../shared/leaving";
import { SAVE_DELAY_MS } from "../lib/cardLayout";

export function useCardFields(meta: DocumentMetaDto, cardTitle: string, onRefresh: () => void, onError: (msg: string) => void) {
    const [title, setTitle] = useState(cardTitle);
    const [body, setBody] = useState(meta.synopsis);
    const editingTitle = useRef(false);
    const editingBody = useRef(false);
    const saveTimer = useRef<number | null>(null);
    const pendingBody = useRef<string | null>(null);

    // Follow outside changes (binder rename, inspector synopsis) unless the
    // user is editing that field right now.
    useEffect(() => {
        if (!editingTitle.current) setTitle(cardTitle);
    }, [cardTitle]);
    useEffect(() => {
        if (!editingBody.current) setBody(meta.synopsis);
    }, [meta.synopsis]);

    const flushBody = useCallback(() => {
        if (saveTimer.current !== null) {
            window.clearTimeout(saveTimer.current);
            saveTimer.current = null;
        }
        const text = pendingBody.current;
        if (text === null) return Promise.resolve();
        pendingBody.current = null;
        return api
            .updateDocument({ id: meta.id, synopsis: text })
            .then(() => undefined)
            .catch((e) => onError(String(e)));
    }, [meta.id, onError]);

    // Save anything pending if the card goes away (folder switch, etc.).
    useEffect(() => {
        const forget = beforeLeaving(flushBody);
        return () => {
            forget();
            void flushBody();
        };
    }, [flushBody]);

    /** Saves the card's own title. Clearing the field goes back to showing the
     *  document title. */
    function commitTitle() {
        editingTitle.current = false;
        const t = title.trim();
        if (t === cardTitle) return;
        const stored = t === meta.title ? "" : t;
        if (!t) setTitle(meta.title);
        api.updateDocument({ id: meta.id, card_title: stored })
            .then(() => onRefresh())
            .catch((e) => onError(String(e)));
    }

    function changeBody(text: string) {
        setBody(text);
        pendingBody.current = text;
        if (saveTimer.current !== null) window.clearTimeout(saveTimer.current);
        saveTimer.current = window.setTimeout(() => void flushBody(), SAVE_DELAY_MS);
    }

    function blurBody() {
        editingBody.current = false;
        const hadPending = pendingBody.current !== null;
        void flushBody().then(() => {
            // Refresh the binder so the inspector & cards agree.
            if (hadPending) onRefresh();
        });
    }

    return {
        title,
        setTitle,
        body,
        commitTitle,
        changeBody,
        blurBody,
        focusTitle: () => {
            editingTitle.current = true;
        },
        focusBody: () => {
            editingBody.current = true;
        },
        cancelTitle: () => {
            setTitle(cardTitle);
            editingTitle.current = false;
        },
    };
}
