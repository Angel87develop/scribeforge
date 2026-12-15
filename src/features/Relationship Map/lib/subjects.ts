/// What changes between the map of the characters, the map of the places and
/// the ones of the sheets of any other type (`../../Sheets/lib/subject.ts`):
/// what its cards are, the kinds of line that join them, and the words of the
/// interface. All the rest of the map is the same for all.

import { createContext, useContext, type ComponentType } from "react";
import type { MapAbout, Portrait } from "../../../shared/ipc";
import { IconPlace, IconPlaceMap, IconRelations } from "../../../shared/ui/Icons";
import { ROLES } from "../../Characters/lib/roles";
import { PLACE_TYPES } from "../../Places/lib/placeTypes";
import { CONNECTIONS } from "./connectionKinds";
import type { Kind } from "./kind";
import { RELATIONSHIPS } from "./relationshipKinds";

/** A character, a place or another sheet, as the map shows them. */
export interface Card {
    /** Id of the sheet document. */
    id: string;
    name: string;
    color: string;
    portrait: Portrait | null;
    /** The part in the story, or the type of place; empty for none. */
    tag: string;
    /** Other names of a character. */
    aliases: string[];
    /** Times a character is named in the story. */
    total?: number;
}

/** A part in the story, or a type of place. */
export interface Tag {
    id: string;
    name: string;
    color: string;
    icon?: ComponentType<{ size?: number }>;
    /** Its cards show the initial of the name, whatever the others do. */
    initial?: boolean;
}

/** The drawing on a card without a picture; null for the initial of its name. */
export function emblemOf({ tags, emblem }: Subject, card: Card) {
    const tag = tags.find((x) => x.id === card.tag);
    return tag?.initial ? null : (tag?.icon ?? emblem);
}

type Plural = [one: string, many: string];

/** English; translated when drawn. */
interface Words {
    title: string;
    back: string;
    /** Name of the first tab of the panel. */
    cards: string;
    panel: string;
    cardCount: Plural;
    lineCount: Plural;
    add: string;
    noCards: string;
    emptyTitle: string;
    emptyText: string;
    emptyButton: string;
    arrange: string;
    tag: string;
    noTag: string;
    line: string;
    lines: string;
    noLines: string;
    addLine: string;
    addLineWith: string;
    lineKind: string;
    between: string;
    /** With `{a}` and `{b}`. */
    what: string;
    notes: string;
    lineNames: string;
    loose: string;
    joinHelp: string;
    deleteHelp: string;
    closeKeys: string;
}

export interface Subject {
    about: MapAbout;
    /** Kind of the sheets that are cards; null for every kind. */
    sheet: string | null;
    /** Before the project's id, in what this computer remembers of the map. */
    memory: string;
    /** The letter that, with Ctrl and Shift, opens and closes the map. */
    closeKey: string;
    icon: ComponentType<{ size?: number }>;
    /** On a card without a picture. Null for the initial of the name. */
    emblem: ComponentType<{ size?: number }> | null;
    kinds: Kind[];
    tags: Tag[];
    /** The tag of a card is not changed on the map. */
    fixedTags?: boolean;
    words: Words;
}

export const CHARACTERS: Subject = {
    about: "characters",
    sheet: "character",
    memory: "",
    closeKey: "g",
    icon: IconRelations,
    emblem: null,
    kinds: RELATIONSHIPS,
    tags: ROLES,
    words: {
        title: "Relationship map",
        back: "Back to the text (Ctrl+Shift+G)",
        cards: "Characters",
        panel: "Characters and notes",
        cardCount: ["{n} character", "{n} characters"],
        lineCount: ["{n} relationship", "{n} relationships"],
        add: "Add a character…",
        noCards: "There are no characters yet. Add the first one below.",
        emptyTitle: "Who is in the story?",
        emptyText: "Add the characters, then drag a line from one card to another to say what is between them.",
        emptyButton: "Add the first character",
        arrange: "Arrange the characters",
        tag: "Part in the story",
        noTag: "No part in the story",
        line: "Relationship",
        lines: "Relationships",
        noLines: "None yet. Drag one of the dots of the card to another character.",
        addLine: "Add relationship",
        addLineWith: "Add relationship with…",
        lineKind: "Kind of relationship",
        between: "What is between them",
        what: "What {a} is to {b}",
        notes: "How it began, what it hides, how it changes…",
        lineNames: "Names of the relationships",
        loose: "Characters without relationships",
        joinHelp: "Join two characters or things",
        deleteHelp: "Delete, or hide a character",
        closeKeys: "Ctrl + Shift + G",
    },
};

export const PLACES: Subject = {
    about: "places",
    sheet: "place",
    memory: "places.",
    closeKey: "k",
    icon: IconPlaceMap,
    emblem: IconPlace,
    kinds: CONNECTIONS,
    tags: PLACE_TYPES,
    words: {
        title: "Place map",
        back: "Back to the text (Ctrl+Shift+K)",
        cards: "Places",
        panel: "Places and notes",
        cardCount: ["{n} place", "{n} places"],
        lineCount: ["{n} connection", "{n} connections"],
        add: "Add a place…",
        noCards: "There are no places yet. Add the first one below.",
        emptyTitle: "Where does the story happen?",
        emptyText: "Add the places, then drag a line from one card to another to say what joins them.",
        emptyButton: "Add the first place",
        arrange: "Arrange the places",
        tag: "Type of place",
        noTag: "No type",
        line: "Connection",
        lines: "Connections",
        noLines: "None yet. Drag one of the dots of the card to another place.",
        addLine: "Add connection",
        addLineWith: "Add connection with…",
        lineKind: "Kind of connection",
        between: "What joins them",
        what: "From {a} to {b}",
        notes: "How long the way takes, who keeps it, what happened there…",
        lineNames: "Names of the connections",
        loose: "Places without connections",
        joinHelp: "Join two places or things",
        deleteHelp: "Delete, or hide a place",
        closeKeys: "Ctrl + Shift + K",
    },
};

export const SubjectContext = createContext<Subject>(CHARACTERS);

/** What the open map is about. */
export const useSubject = (): Subject => useContext(SubjectContext);
