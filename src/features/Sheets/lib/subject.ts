/// The map of the sheets of a type, and the one where every sheet is, for
/// `../Relationship Map/StoryMap.tsx`.

import { createElement, type ComponentType } from "react";
import { IconSheets } from "../../../shared/ui/Icons";
import { RELATIONSHIPS } from "../../Relationship Map/lib/relationshipKinds";
import type { Subject } from "../../Relationship Map/lib/subjects";
import { THINGS, withThings } from "../../Relationship Map/lib/thingKinds";
import { Emblem } from "../components/Emblem";
import { sortingField, tagsOf, type SheetKindInfo } from "./kinds";

type Icon = ComponentType<{ size?: number }>;

/** The emblem of a type as an icon. The same one every time, so that what
 *  shows it is not drawn again from nothing. */
const icons = new Map<string, Icon>();
export function iconOf(id: string): Icon {
    const known = icons.get(id);
    if (known) return known;
    const made: Icon = ({ size }) => createElement(Emblem, { id, size });
    icons.set(id, made);
    return made;
}

const WORDS: Subject["words"] = {
    title: "Map of everything",
    back: "Close the map (Ctrl+Shift+E)",
    cards: "Sheets",
    panel: "Sheets and notes",
    cardCount: ["{n} sheet", "{n} sheets"],
    lineCount: ["{n} relationship", "{n} relationships"],
    add: "Add a sheet…",
    noCards: "There are no sheets yet. Add the first one below.",
    emptyTitle: "What is there in your world?",
    emptyText: "Add the sheets, then drag a line from one card to another to say what is between them.",
    emptyButton: "Add the first sheet",
    arrange: "Arrange the sheets",
    tag: "Type",
    noTag: "No type",
    line: "Relationship",
    lines: "Relationships",
    noLines: "None yet. Drag one of the dots of the card to another sheet.",
    addLine: "Add relationship",
    addLineWith: "Add relationship with…",
    lineKind: "Kind of relationship",
    between: "What is between them",
    what: "What {a} is to {b}",
    notes: "How it began, what it hides, how it changes…",
    lineNames: "Names of the relationships",
    loose: "Sheets without relationships",
    joinHelp: "Join two sheets or things",
    deleteHelp: "Delete, or hide a sheet",
    closeKeys: "Ctrl + Shift + E",
};

/** The words of the user are shown as they are: `t` does not know them. */
export function typeSubject(kind: SheetKindInfo): Subject {
    const field = sortingField(kind);
    return {
        about: `type:${kind.id}`,
        sheet: kind.id,
        memory: `${kind.id}.`,
        closeKey: "e",
        icon: iconOf(kind.icon),
        emblem: iconOf(kind.icon),
        kinds: THINGS,
        tags: tagsOf(field),
        words: { ...WORDS, title: kind.plural, cards: kind.plural, tag: field?.label ?? "Type" },
    };
}

/** Here the tag of a card is its kind, which is not changed on the map. */
export function everythingSubject(kinds: SheetKindInfo[]): Subject {
    return {
        about: "everything",
        sheet: null,
        memory: "everything.",
        closeKey: "e",
        icon: IconSheets,
        emblem: iconOf("page"),
        kinds: withThings(RELATIONSHIPS),
        // A character without a picture shows an initial, as on its own map.
        tags: kinds.map((k) => ({ id: k.id, name: k.name, color: k.color, icon: k.id === "character" ? undefined : iconOf(k.icon), initial: k.id === "character" })),
        fixedTags: true,
        words: WORDS,
    };
}
