/// The names of the kinds of tie, in English; translated when drawn.

import type { SiblingNature } from "../lib/changes";
import type { Show } from "../lib/views";
import type { Bond, Nature } from "../lib/words";

export const NATURES: { id: Nature; name: string }[] = [
    { id: "blood", name: "By blood" },
    { id: "adopted", name: "Adopted" },
    { id: "step", name: "Of a partner" },
    { id: "foster", name: "In their care" },
];

export const BONDS: { id: Bond; name: string }[] = [
    { id: "married", name: "Married" },
    { id: "partner", name: "Couple" },
    { id: "betrothed", name: "Engaged" },
    { id: "lover", name: "Lovers" },
    { id: "former", name: "No longer together" },
];

export const SIBLING_NATURES: { id: SiblingNature; name: string }[] = [
    { id: "full", name: "Of the same parents" },
    { id: "half", name: "Of one parent" },
    { id: "step", name: "Of parents who got together" },
];

export const SHOWS: { id: Show; name: string; title: string }[] = [
    { id: "everyone", name: "Everyone", title: "All the families of the story" },
    { id: "close", name: "Close family", title: "Two generations up and down, with siblings" },
    { id: "ancestors", name: "Ancestors", title: "Only those they come from" },
    { id: "descendants", name: "Descendants", title: "Only those who come from them" },
];
