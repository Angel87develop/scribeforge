/// The places of the book: the ones that are on the map and the ones to put.

import { useState } from "react";
import { t } from "../../../../shared/i18n";
import { IconPlus } from "../../../../shared/ui/Icons";
import { findPlaceType } from "../../../Places/lib/placeTypes";
import { useEditor } from "../../hooks/useEditor";
import { useStory } from "../story";
import { Hint, Section } from "../controls";
import { IconPin } from "../icons";

export function PlacesOptions() {
    const editor = useEditor();
    const { places, addPlace } = useStory();
    const [name, setName] = useState("");
    const { map, placing, readOnly } = editor;
    const there = new Map(map.pins.map((pin) => [pin.place, pin]));
    const list = [...places].sort((a, b) => +there.has(a.id) - +there.has(b.id) || a.name.localeCompare(b.name));

    const add = async () => {
        if (await addPlace(name)) setName("");
    };
    return (
        <>
            <Section>
                {!readOnly && (
                    <form
                        className="wm-add"
                        onSubmit={(e) => {
                            e.preventDefault();
                            void add();
                        }}
                    >
                        <input type="text" value={name} placeholder={t("New place")} aria-label={t("New place")} onChange={(e) => setName(e.target.value)} />
                        <button type="submit" className="wm-icon" disabled={!name.trim()} title={t("Add place")} aria-label={t("Add place")}>
                            <IconPlus size={14} />
                        </button>
                    </form>
                )}
                <ul className="wm-places">
                    {list.map((place) => {
                        const pin = there.get(place.id);
                        const type = findPlaceType(place.kind);
                        const Icon = type?.icon ?? IconPin;
                        return (
                            <li key={place.id}>
                                <button
                                    type="button"
                                    className={pin ? "there" : ""}
                                    aria-pressed={placing === place.id}
                                    disabled={readOnly && !pin}
                                    onClick={() => {
                                        if (!pin) return editor.place(placing === place.id ? null : place.id);
                                        editor.select(new Set([place.id]));
                                        editor.goTo(pin.x, pin.y);
                                    }}
                                >
                                    <i style={{ color: type?.color ?? place.color }}>
                                        <Icon size={15} />
                                    </i>
                                    <span>{place.name}</span>
                                    {!pin && !readOnly && <em>{t("Put")}</em>}
                                </button>
                            </li>
                        );
                    })}
                </ul>
            </Section>
            <Hint>
                {placing
                    ? t("Click on the map where it is.")
                    : places.length
                      ? t("Choose a place and click on the map. A double click on one that is there opens the map of its inside, or its sheet.")
                      : t("The book has no places yet. Write the name of the first one.")}
            </Hint>
        </>
    );
}
