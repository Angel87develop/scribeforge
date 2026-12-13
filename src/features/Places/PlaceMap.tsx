/// The map of places: where the story happens, with lines that say what joins
/// each place to the others. It is the relationship map
/// (`../Relationship Map/StoryMap.tsx`) with places for cards.

import { useMemo } from "react";
import { PLACES, type Card } from "../Relationship Map/lib/subjects";
import { StoryMap, type MapProps } from "../Relationship Map/StoryMap";
import { PlaceDialog } from "./components/PlaceDialog";
import { usePlaces } from "./hooks/usePlaces";

interface Props extends MapProps {
    /** Read the binder again. */
    onRefresh: () => Promise<void>;
}

export function PlaceMap({ onRefresh, ...props }: Props) {
    const { binder, onError } = props;
    const { places, add, update } = usePlaces({ binder, onRefresh, onError });
    const cards = useMemo(
        () => places?.map(({ picture, kind, ...p }): Card => ({ ...p, portrait: picture, tag: kind, aliases: [] })) ?? null,
        [places],
    );
    return (
        <StoryMap
            {...props}
            subject={PLACES}
            cards={cards}
            onAddCard={add}
            onTag={(id, kind) => void update({ id, kind })}
            profile={(id, onOpenSheet, onClose) => (
                <PlaceDialog
                    key={id}
                    place={places!.find((p) => p.id === id)!}
                    onUpdate={update}
                    onOpenSheet={onOpenSheet}
                    onClose={onClose}
                    onError={onError}
                />
            )}
        />
    );
}
