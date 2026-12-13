/// The relationship map: the characters of the story, joined by lines that say
/// what is between them.

import { useMemo } from "react";
import { useCharacters } from "../Characters/characters";
import { CharacterDialog } from "../Characters/components/CharacterDialog";
import { CHARACTERS, type Card } from "./lib/subjects";
import { StoryMap, type MapProps } from "./StoryMap";

export function RelationshipMap(props: MapProps) {
    const { characters, add, update } = useCharacters();
    const cards = useMemo(() => characters?.map((c): Card => ({ ...c, tag: c.role })) ?? null, [characters]);
    return (
        <StoryMap
            {...props}
            subject={CHARACTERS}
            cards={cards}
            onAddCard={add}
            onTag={(id, role) => void update({ id, role })}
            profile={(id, onOpenSheet, onClose) => (
                <CharacterDialog
                    key={id}
                    character={characters!.find((c) => c.id === id)!}
                    onOpenSheet={onOpenSheet}
                    onClose={onClose}
                    onError={props.onError}
                />
            )}
        />
    );
}
