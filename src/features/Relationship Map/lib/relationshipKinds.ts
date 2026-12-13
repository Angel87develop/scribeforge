/// The kinds of relationship between characters, each with its colour and the
/// usual ones to choose from. Its ids are stored, and none is used for the
/// connections between places.

import { OTHER, type Kind } from "./kind";

export const RELATIONSHIPS: Kind[] = [
    {
        id: "family",
        name: "Family",
        color: "#a3672f",
        suggestions: [
            { label: "Parent", back: "Child" },
            { label: "Sibling" },
            { label: "Twin" },
            { label: "Grandparent", back: "Grandchild" },
            { label: "Uncle or aunt", back: "Nephew or niece" },
            { label: "Cousin" },
            { label: "Guardian", back: "Ward" },
            { label: "In-laws" },
            { label: "Same bloodline" },
        ],
    },
    {
        id: "love",
        name: "Love",
        color: "#cf4379",
        suggestions: [
            { label: "Spouse" },
            { label: "Partner" },
            { label: "Betrothed" },
            { label: "Lover" },
            { label: "Forbidden love" },
            { label: "Former partner" },
            { label: "In love with", oneWay: true },
        ],
    },
    {
        id: "friendship",
        name: "Friendship",
        color: "#4d9447",
        suggestions: [{ label: "Best friend" }, { label: "Friend" }, { label: "Childhood friend" }, { label: "Acquaintance" }],
    },
    {
        id: "alliance",
        name: "Alliance",
        color: "#2f86c1",
        suggestions: [
            { label: "Ally" },
            { label: "Sworn ally" },
            { label: "Same faction" },
            { label: "Protector", back: "Protected" },
            { label: "Saved the life of", oneWay: true },
            { label: "Owes a favour to", oneWay: true },
        ],
    },
    {
        id: "conflict",
        name: "Conflict",
        color: "#d23f31",
        suggestions: [
            { label: "Enemy" },
            { label: "Sworn enemy" },
            { label: "Rival" },
            { label: "Pursuer", back: "Pursued" },
            { label: "Betrayed", oneWay: true },
            { label: "Wants revenge on", oneWay: true },
            { label: "Killed", oneWay: true },
        ],
    },
    {
        id: "guidance",
        name: "Guidance",
        color: "#8b3fb0",
        suggestions: [
            { label: "Mentor", back: "Student" },
            { label: "Adviser", back: "Advised" },
            { label: "Priest", back: "Devotee" },
            { label: "Healer", back: "Healed" },
        ],
    },
    {
        id: "power",
        name: "Work and power",
        color: "#a37c12",
        suggestions: [
            { label: "Colleague" },
            { label: "Boss", back: "Employee" },
            { label: "Master", back: "Servant" },
            { label: "Leader", back: "Follower" },
        ],
    },
    {
        id: "secret",
        name: "Secrets",
        color: "#4d5f7a",
        suggestions: [
            { label: "Informant", back: "Contact" },
            { label: "Spies on", oneWay: true },
            { label: "Blackmails", oneWay: true },
            { label: "Hides something from", oneWay: true },
            { label: "Knows the secret of", oneWay: true },
            { label: "Same person" },
        ],
    },
    OTHER,
];
