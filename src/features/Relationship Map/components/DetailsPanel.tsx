/// The panel on the right, about the only thing selected.

import type { RelationshipMapDto } from "../../../shared/ipc";
import type { MapData } from "../hooks/useMapData";
import * as edit from "../lib/changes";
import type { Details } from "../lib/selected";
import type { Card } from "../lib/subjects";
import { ArrowDetails, CardDetails, RelationshipDetails } from "./Details";

interface Props {
    details: Details;
    data: RelationshipMapDto;
    cards: Card[];
    editable: boolean;
    change: MapData["change"];
    onTag: (card: string, tag: string) => void;
    /** Change the name, the colour or the picture. */
    onProfile: (card: string) => void;
    onOpenSheet: (card: string) => void;
    onJoin: (from: string, to: string) => void;
    onDelete: () => void;
    onSelect: (id: string | null) => void;
    /** Select something and bring it to the middle. */
    onGo: (id: string) => void;
    onHover: (id: string | null) => void;
}

export function DetailsPanel(props: Props) {
    const { details, data, cards, editable, change, onDelete, onSelect } = props;
    const onClose = () => onSelect(null);
    switch (details.kind) {
        case "card": {
            const { card } = details;
            const { id } = card;
            return (
                <CardDetails
                    key={id}
                    card={card}
                    cards={cards}
                    relationships={data.relationships.filter((r) => r.from === id || r.to === id)}
                    editable={editable}
                    onTag={(tag) => props.onTag(id, tag)}
                    onEdit={() => props.onProfile(id)}
                    onOpenSheet={() => props.onOpenSheet(id)}
                    onHide={() => change(edit.hide([id], true))}
                    onRelate={(other) => props.onJoin(id, other)}
                    onSelect={onSelect}
                    onHover={props.onHover}
                    onClose={onClose}
                />
            );
        }
        case "relationship": {
            const { relationship, from, to } = details;
            const { id } = relationship;
            return (
                <RelationshipDetails
                    key={id}
                    relationship={relationship}
                    from={from}
                    to={to}
                    editable={editable}
                    bent={id in data.map.bends}
                    onPatch={(patch, group) => change(edit.patchRelationship(id, patch), group && `${id}.${group}`)}
                    onFlip={() => change(edit.flipRelationship(id))}
                    onStraighten={() => change(edit.bend(id, null))}
                    onDelete={onDelete}
                    onSelect={props.onGo}
                    onClose={onClose}
                />
            );
        }
        case "arrow": {
            const { arrow } = details;
            return (
                <ArrowDetails
                    key={arrow.id}
                    arrow={arrow}
                    editable={editable}
                    bent={arrow.id in data.map.bends}
                    onPatch={(patch, group) => change(edit.patchArrow(arrow.id, patch), group && `${arrow.id}.${group}`)}
                    onStraighten={() => change(edit.bend(arrow.id, null))}
                    onDelete={onDelete}
                    onClose={onClose}
                />
            );
        }
    }
}
