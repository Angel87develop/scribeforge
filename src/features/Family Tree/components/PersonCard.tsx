/// Somebody of the tree: the card of the relationship map, with what they are
/// to the person selected. Whoever has to exist but is not known yet has an
/// empty one.

import { memo, type CSSProperties } from "react";
import { t } from "../../../shared/i18n";
import type { CharacterDto } from "../../../shared/ipc";
import { IconPlus } from "../../../shared/ui/Icons";
import { usePortrait } from "../../Characters/hooks/usePortrait";
import { initialOf, portraitStyle } from "../../Characters/lib/portrait";
import type { Relative } from "../lib/changes";

interface Props {
    id: string;
    /** Undefined for a stranger. */
    person: CharacterDto | undefined;
    x: number;
    y: number;
    /** What they are to the one selected. */
    kin: string | null;
    /** Extra classes: selected, dim. */
    state: string;
    /** Where something dragged over it would join. */
    zone: Relative | null;
    /** Shows the buttons to add family around it. */
    onAdd?: (is: Relative) => void;
}

export const PLUS: { is: Relative; side: string; title: string }[] = [
    { is: "parent", side: "n", title: "Add a parent" },
    { is: "sibling", side: "w", title: "Add a sibling" },
    { is: "partner", side: "e", title: "Add a partner" },
    { is: "child", side: "s", title: "Add a child" },
];

const ZONES: { is: Relative; title: string }[] = [
    { is: "parent", title: "Parent" },
    { is: "sibling", title: "Sibling" },
    { is: "partner", title: "Partner" },
    { is: "child", title: "Child" },
];

export const PersonCard = memo(function PersonCard({ id, person, x, y, kin, state, zone, onAdd }: Props) {
    const image = usePortrait(person?.portrait?.id);
    const name = person?.name ?? t("Unknown");
    return (
        <div
            className={`rm-card ft-card ${state}${person ? "" : " stranger"}`}
            data-person={id}
            style={{ transform: `translate(${x}px, ${y}px)`, "--character": person?.color ?? "transparent" } as CSSProperties}
        >
            <div className="rm-card-paper">
                <div className="rm-card-portrait">
                    {person?.portrait && image ? (
                        <img src={image.url} alt="" draggable={false} style={portraitStyle(image.aspect, person.portrait)} />
                    ) : (
                        <span className="rm-card-initial">{person ? initialOf(name) : "?"}</span>
                    )}
                </div>
                <div className="rm-card-name">
                    <span>{name}</span>
                </div>
                {kin && <span className="ft-kin">{kin}</span>}
                {zone && (
                    <div className="ft-zones" aria-hidden="true">
                        {ZONES.map((z) => (
                            <span key={z.is} className={`${z.is}${z.is === zone ? " on" : ""}`}>
                                {t(z.title)}
                            </span>
                        ))}
                    </div>
                )}
            </div>
            {onAdd &&
                PLUS.map(({ is, side, title }) => (
                    <button key={is} type="button" className={`ft-plus ${side}`} title={t(title)} aria-label={t(title)} onClick={() => onAdd(is)}>
                        <IconPlus size={12} />
                    </button>
                ))}
        </div>
    );
});
