/// The circle of a card, for the panels.

import { CharacterAvatar } from "../../Characters/components/CharacterAvatar";
import { emblemOf, useSubject, type Card } from "../lib/subjects";

export function CardAvatar({ card, size }: { card: Card; size: number }) {
    const Emblem = emblemOf(useSubject(), card);
    return <CharacterAvatar character={card} size={size} emblem={Emblem && <Emblem size={size * 0.56} />} />;
}
