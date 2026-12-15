/// The kinds of relationship between things: objects, factions, languages… The
/// ids that the characters have too (`relationshipKinds.ts`) keep their name
/// and colour, with other suggestions.

import { OTHER, type Kind } from "./kind";

/** Only between things. */
const OWN: Kind[] = [
    {
        id: "part",
        name: "Belongs",
        color: "#2b9a95",
        suggestions: [
            { label: "Owns", back: "Belongs to" },
            { label: "Contains", back: "Is inside" },
            { label: "Part of", oneWay: true },
            { label: "Member of", oneWay: true },
            { label: "Kept by", oneWay: true },
        ],
    },
    {
        id: "origin",
        name: "Origin",
        color: "#8a7a66",
        suggestions: [
            { label: "Made by", oneWay: true },
            { label: "Comes from", oneWay: true },
            { label: "Split from", oneWay: true },
            { label: "Inspired by", oneWay: true },
            { label: "Replaced", oneWay: true },
        ],
    },
    {
        id: "use",
        name: "Use",
        color: "#7d8f2a",
        suggestions: [
            { label: "Uses", oneWay: true },
            { label: "Needs", oneWay: true },
            { label: "They only work together" },
            { label: "Opens", oneWay: true },
            { label: "Cures", oneWay: true },
            { label: "Believes in", oneWay: true },
        ],
    },
    {
        id: "likeness",
        name: "Likeness",
        color: "#5a62c4",
        suggestions: [
            { label: "Related" },
            { label: "Opposites" },
            { label: "Variant of", oneWay: true },
            { label: "Mistaken for", oneWay: true },
            { label: "Symbol of", oneWay: true },
        ],
    },
];

const SHARED: Kind[] = [
    {
        id: "alliance",
        name: "Alliance",
        color: "#2f86c1",
        suggestions: [{ label: "Allies" }, { label: "They trade" }, { label: "Protects", oneWay: true }, { label: "Owes a debt to", oneWay: true }],
    },
    {
        id: "conflict",
        name: "Conflict",
        color: "#d23f31",
        suggestions: [{ label: "At war" }, { label: "Rivals" }, { label: "Destroys", oneWay: true }, { label: "Seeks", oneWay: true }, { label: "Forbids", oneWay: true }],
    },
    {
        id: "power",
        name: "Work and power",
        color: "#a37c12",
        suggestions: [{ label: "Rules over", back: "Obeys" }, { label: "Keeps watch on", oneWay: true }, { label: "Serves", oneWay: true }],
    },
    {
        id: "secret",
        name: "Secrets",
        color: "#4d5f7a",
        suggestions: [{ label: "They are the same" }, { label: "Hides the truth about", oneWay: true }, { label: "Leads to", oneWay: true }],
    },
];

export const THINGS: Kind[] = [...OWN, ...SHARED, OTHER];

/** For the map where everything is: the kinds of the people and these. */
export const withThings = (people: Kind[]): Kind[] => [...people.filter((k) => k.id !== OTHER.id), ...OWN, OTHER];

export { OWN as OWN_KINDS };
