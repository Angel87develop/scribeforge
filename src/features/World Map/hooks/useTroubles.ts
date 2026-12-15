/// What does not fit in the timeline because of the distances, for the view
/// of the timeline.

import { useEffect, useState } from "react";
import { api, type TimelineEvent } from "../../../shared/ipc";
import { getLanguage } from "../../../shared/i18n";

export interface WrittenTrouble {
    /** Sheet of the character. */
    who: string | null;
    text: string;
}

/** The problems that end in each event. */
export function useTroubles(events: readonly TimelineEvent[] | null): ReadonlyMap<string, WrittenTrouble[]> {
    const [troubles, setTroubles] = useState<ReadonlyMap<string, WrittenTrouble[]>>(new Map());
    useEffect(() => {
        if (!events) return;
        let gone = false;
        void (async () => {
            const raw = await api.getAtlas();
            if (!raw.maps.length) return new Map<string, WrittenTrouble[]>();
            const [{ openAtlas }, { checkStory }, { tell }] = await Promise.all([import("../lib/open"), import("../lib/travel"), import("../lib/words")]);
            const atlas = openAtlas(raw);
            const out = new Map<string, WrittenTrouble[]>();
            for (const trouble of checkStory(atlas.maps, events, atlas)) {
                const unit = atlas.maps.find((m) => m.id === trouble.map)?.unit ?? "";
                out.set(trouble.to.id, [...(out.get(trouble.to.id) ?? []), { who: trouble.who, text: tell(trouble, unit, getLanguage()) }]);
            }
            return out;
        })()
            .then((found) => !gone && setTroubles(found))
            // The timeline is as good without them.
            .catch(() => undefined);
        return () => {
            gone = true;
        };
    }, [events]);
    return troubles;
}
