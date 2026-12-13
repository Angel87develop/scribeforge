/// The circle of a card, for the panels.

import { CharacterAvatar } from "../../Characters/components/CharacterAvatar";
import { useSubject, type Card } from "../lib/subjects";

export function CardAvatar({ card, size }: { card: Card; size: number }) {
    const { tags, emblem } = useSubject();
    const Emblem = tags.find((x) => x.id === card.tag)?.icon ?? emblem;
    return <CharacterAvatar character={card} size={size} emblem={Emblem && <Emblem size={size * 0.56} />} />;
}
