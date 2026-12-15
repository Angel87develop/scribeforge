/// Types of sheet ready to use. One becomes the user's own when it is picked:
/// its words are written in the language of the interface at that moment.

import type { FieldKind, FieldSpec, SheetType } from "../../../shared/ipc";
import { t } from "../../../shared/i18n";

interface PresetField {
    /** English; translated when the type is made. */
    label: string;
    kind?: FieldKind;
    options?: string[];
}

export interface Preset {
    icon: string;
    color: string;
    name: string;
    plural: string;
    /** What it is good for. */
    about: string;
    fields: PresetField[];
}

const text = (labels: string[]): PresetField[] => labels.map((label) => ({ label }));

export const PRESETS: Preset[] = [
    {
        icon: "sword",
        color: "#a3672f",
        name: "Object",
        plural: "Objects",
        about: "Weapons, jewels, letters: what passes from hand to hand.",
        fields: [
            { label: "Kind of object", kind: "choice", options: ["Weapon", "Jewel", "Clothing", "Document", "Tool", "Relic"] },
            ...text(["Description", "Whose it is", "Where it is now", "Where it comes from", "What it can do", "What it costs to use it"]),
            { label: "There is only one", kind: "check" },
        ],
    },
    {
        icon: "banner",
        color: "#8b3fb0",
        name: "Faction",
        plural: "Factions",
        about: "Kingdoms, guilds, gangs: who pulls on each side.",
        fields: [
            { label: "Kind of faction", kind: "choice", options: ["Kingdom", "Guild", "Army", "Order", "Company", "Secret society", "Gang"] },
            ...text(["Motto", "Who leads it", "Members", "What it wants", "How it gets it", "What it has", "What it hides"]),
            { label: "Power", kind: "level" },
        ],
    },
    {
        icon: "magic",
        color: "#2f6fc1",
        name: "Magic",
        plural: "Magic",
        about: "Spells, gifts and curses, with what they cost.",
        fields: [
            { label: "Kind of magic", kind: "choice", options: ["Spell", "Gift", "Ritual", "Curse", "Prophecy"] },
            ...text(["What it does", "Who can use it", "How it is used", "What it costs", "What it cannot do", "Where it comes from"]),
            { label: "Strength", kind: "level" },
        ],
    },
    {
        icon: "speech",
        color: "#2b9a95",
        name: "Language",
        plural: "Languages",
        about: "How it sounds, how it is written and the words you use.",
        fields: text(["Who speaks it", "How it sounds", "How it is written", "Greetings", "Words", "Sayings", "Insults", "Names of people", "Names of places"]),
    },
    {
        icon: "paw",
        color: "#4d9447",
        name: "Creature",
        plural: "Creatures",
        about: "Animals, beasts and spirits of your world.",
        fields: [
            { label: "Kind of creature", kind: "choice", options: ["Animal", "Beast", "Spirit", "Undead", "Made by someone"] },
            ...text(["Appearance", "Where it lives", "What it eats", "How it behaves", "What it can do", "Weak point"]),
            { label: "Danger", kind: "level" },
            { label: "It understands people", kind: "check" },
        ],
    },
    {
        icon: "temple",
        color: "#9c2442",
        name: "Religion",
        plural: "Religions",
        about: "Gods, rites and what nobody may do.",
        fields: text(["Gods", "What they believe", "Rites", "Who leads the rites", "Sacred places", "Feasts", "What is forbidden", "Who follows it"]),
    },
    {
        icon: "people",
        color: "#b07a12",
        name: "People and culture",
        plural: "Peoples and cultures",
        about: "How they live, eat, marry and judge.",
        fields: text(["Where they live", "Appearance", "Clothes", "Food", "Customs", "Family and marriage", "Laws", "Art and music", "How they see the others"]),
    },
    {
        icon: "glass",
        color: "#4d5f7a",
        name: "Event of the past",
        plural: "Events of the past",
        about: "Wars, foundings and disasters from before the story.",
        fields: text(["When", "Where", "What happened", "Who was there", "Why", "What it left behind", "How it is told today"]),
    },
    {
        icon: "gear",
        color: "#5f6774",
        name: "Invention",
        plural: "Inventions",
        about: "Machines and technology, and what they change.",
        fields: text(["What it is for", "How it works", "Who made it", "Who has it", "What it needs", "What can go wrong", "What it changed"]),
    },
    {
        icon: "leaf",
        color: "#2f7d4b",
        name: "Plant or substance",
        plural: "Plants and substances",
        about: "Remedies, poisons and drugs.",
        fields: [
            { label: "Kind of substance", kind: "choice", options: ["Remedy", "Poison", "Drug", "Food", "Mineral"] },
            ...text(["What it looks like", "Where it is found", "What it is for", "Effects", "Antidote"]),
            { label: "Danger", kind: "level" },
        ],
    },
    {
        icon: "ship",
        color: "#1f7f93",
        name: "Ship or vehicle",
        plural: "Ships and vehicles",
        about: "What they travel in, and who is on board.",
        fields: text(["Kind of vehicle", "Who commands it", "Crew", "Speed", "Weapons", "What is on board", "Its history"]),
    },
    {
        icon: "eye",
        color: "#d23f31",
        name: "Clue",
        plural: "Clues",
        about: "For a mystery: what is found, and what it means.",
        fields: [
            ...text(["What it is", "Who finds it", "Where it was", "In which chapter", "What it seems to mean", "What it really means", "Who knows the truth"]),
            { label: "It is a false trail", kind: "check" },
        ],
    },
];

const own = (f: PresetField): FieldSpec => ({ label: t(f.label), kind: f.kind ?? "", options: f.options?.map((o) => t(o)) ?? [] });

/** Ids are never shown, and never used again. */
export const newTypeId = (): string => `t-${crypto.randomUUID()}`;

/** A type of the user from one of these, or a blank one. */
export function fromPreset(p: Preset | null): SheetType {
    if (!p) return { id: newTypeId(), name: "", plural: "", icon: "page", color: "#5f6774", fields: [{ label: t("Description"), kind: "", options: [] }] };
    return { id: newTypeId(), name: t(p.name), plural: t(p.plural), icon: p.icon, color: p.color, fields: p.fields.map(own) };
}
