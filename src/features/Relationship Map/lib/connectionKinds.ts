/// The kinds of connection between places, each with its colour and the usual
/// ones to choose from. Its ids are stored, and none is used for the
/// relationships between characters.

import { OTHER, type Kind } from "./kind";

export const CONNECTIONS: Kind[] = [
    {
        id: "route",
        name: "Ways",
        color: "#a3672f",
        suggestions: [
            { label: "Road" },
            { label: "Path" },
            { label: "River" },
            { label: "Sea route" },
            { label: "Bridge" },
            { label: "Tunnel" },
            { label: "Railway" },
            { label: "Secret passage" },
            { label: "Portal" },
            { label: "Leads to", oneWay: true },
        ],
    },
    {
        id: "inside",
        name: "Belonging",
        color: "#4d9447",
        suggestions: [
            { label: "Contains", back: "Is inside" },
            { label: "Capital of", oneWay: true },
            { label: "Belongs to", oneWay: true },
            { label: "Above", back: "Below" },
        ],
    },
    {
        id: "near",
        name: "Nearness",
        color: "#2b9a95",
        suggestions: [
            { label: "Neighbours" },
            { label: "They share a border" },
            { label: "Within sight" },
            { label: "Facing each other" },
            { label: "A day away" },
            { label: "Very far apart" },
        ],
    },
    {
        id: "trade",
        name: "Trade",
        color: "#a37c12",
        suggestions: [
            { label: "They trade" },
            { label: "Supplies", oneWay: true },
            { label: "Depends on", oneWay: true },
            { label: "Smuggling" },
        ],
    },
    {
        id: "pact",
        name: "Alliance",
        color: "#2f86c1",
        suggestions: [
            { label: "Allies" },
            { label: "Same people" },
            { label: "Same faith" },
            { label: "Protects", oneWay: true },
            { label: "Takes in those who flee from", oneWay: true },
        ],
    },
    {
        id: "war",
        name: "Conflict",
        color: "#d23f31",
        suggestions: [
            { label: "At war" },
            { label: "Rivals" },
            { label: "Disputed border" },
            { label: "Besieges", oneWay: true },
            { label: "Invaded", oneWay: true },
            { label: "Destroyed", oneWay: true },
        ],
    },
    {
        id: "rule",
        name: "Power",
        color: "#8b3fb0",
        suggestions: [
            { label: "Rules over", back: "Obeys" },
            { label: "Colony of", oneWay: true },
            { label: "Pays tribute to", oneWay: true },
            { label: "Keeps watch on", oneWay: true },
        ],
    },
    {
        id: "past",
        name: "Past",
        color: "#4d5f7a",
        suggestions: [
            { label: "Built on the ruins of", oneWay: true },
            { label: "Founded by people from", oneWay: true },
            { label: "They were one place" },
            { label: "The same place in another time" },
            { label: "Reflection of", oneWay: true },
            { label: "Hides the truth about", oneWay: true },
        ],
    },
    OTHER,
];
