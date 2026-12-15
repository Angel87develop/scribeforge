/// A character or a place on the map: the picture fading into a strip of paper
/// with the name, the part in the story or the type of place, and the dots to
/// draw a line from.

import { memo, type CSSProperties } from "react";
import { t } from "../../../shared/i18n";
import { usePortrait } from "../../Characters/hooks/usePortrait";
import { initialOf, portraitStyle } from "../../Characters/lib/portrait";
import { emblemOf, useSubject, type Card } from "../lib/subjects";

interface Props {
    card: Card;
    x: number;
    y: number;
    /** Extra classes: selected, dim, target. */
    state: string;
}

export const MapCard = memo(function MapCard({ card, x, y, state }: Props) {
    const { id, name, color, portrait } = card;
    const subject = useSubject();
    const image = usePortrait(portrait?.id);
    const tag = subject.tags.find((x) => x.id === card.tag);
    const Emblem = emblemOf(subject, card);
    return (
        <div
            className={`rm-card ${state}`}
            data-node={id}
            style={{ transform: `translate(${x}px, ${y}px)`, "--character": color } as CSSProperties}
        >
            <div className="rm-card-paper">
                <div className="rm-card-portrait">
                    {portrait && image ? (
                        <img src={image.url} alt="" draggable={false} style={portraitStyle(image.aspect, portrait)} />
                    ) : (
                        <span className="rm-card-initial">{Emblem ? <Emblem size={58} /> : initialOf(name)}</span>
                    )}
                </div>
                <div className="rm-card-name">
                    <span>{name}</span>
                </div>
                {tag && (
                    <span className="rm-card-role" style={{ background: tag.color }}>
                        {t(tag.name)}
                    </span>
                )}
            </div>
            <JoinDots />
        </div>
    );
});

/** One at each edge of a card or an item. */
export function JoinDots() {
    return (
        <>
            {["n", "e", "s", "w"].map((side) => (
                <span key={side} className={`rm-join ${side}`} data-join={side} title={t("Drag to join it to another")} />
            ))}
        </>
    );
}
