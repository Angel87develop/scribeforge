/// What the maps know of the book.

import { createContext, useContext } from "react";
import type { CharacterDto, PlaceDto, TimelineEvent } from "../../../shared/ipc";
import type { TravelRules, WorldMap } from "../lib/model";
import type { Trouble } from "../lib/travel";

export interface Story {
    maps: readonly WorldMap[];
    places: readonly PlaceDto[];
    characters: readonly CharacterDto[];
    /** In the order of the story. */
    events: readonly TimelineEvent[];
    rules: TravelRules;
    openRules: () => void;
    /** What does not fit in the timeline, in all the maps. */
    troubles: readonly Trouble[];
    /** Writes a new sheet. True when it was added. */
    addPlace: (name: string) => Promise<boolean>;
}

export const StoryContext = createContext<Story | null>(null);
export const useStory = (): Story => useContext(StoryContext)!;
