/// Edit a place: name, type, colour and picture.

import { useState } from "react";
import type { PlaceDto, UpdatePlaceArgs } from "../../../shared/ipc";
import { t } from "../../../shared/i18n";
import { IconPlace } from "../../../shared/ui/Icons";
import { ProfileDialog } from "../../Characters/components/ProfileDialog";
import { findPlaceType, PLACE_TYPES } from "../lib/placeTypes";

interface Props {
    place: PlaceDto;
    /** True when the change was stored. */
    onUpdate: (args: UpdatePlaceArgs) => Promise<boolean>;
    onOpenSheet: () => void;
    onClose: () => void;
    onError: (msg: string) => void;
}

export function PlaceDialog({ place, onUpdate, ...rest }: Props) {
    const [kind, setKind] = useState(place.kind);
    const type = findPlaceType(kind);
    const Emblem = type?.icon ?? IconPlace;
    return (
        <ProfileDialog
            {...rest}
            title={t("Edit place")}
            id={place.id}
            name={place.name}
            color={place.color}
            portrait={place.picture}
            emblem={<Emblem size={76} />}
            onSave={(change) => onUpdate({ ...change, kind })}
        >
            <label className="form-field">
                <span className="form-field-label">{t("Type of place")}</span>
                <select value={type ? kind : ""} onChange={(e) => setKind(e.target.value)}>
                    <option value="">{t("No type")}</option>
                    {PLACE_TYPES.map((p) => (
                        <option key={p.id} value={p.id}>
                            {t(p.name)}
                        </option>
                    ))}
                </select>
            </label>
        </ProfileDialog>
    );
}
