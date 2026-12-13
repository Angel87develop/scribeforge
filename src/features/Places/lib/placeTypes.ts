/// What a place is. Its picture stands on the card while the place has none
/// of its own.

import type { ComponentType } from "react";
import {
    IconBuilding,
    IconCastle,
    IconCave,
    IconCity,
    IconForest,
    IconIsland,
    IconMountain,
    IconPlanet,
    IconRegion,
    IconRuins,
    IconTemple,
    IconVillage,
    IconWaves,
} from "../../../shared/ui/Icons";

export interface PlaceType {
    id: string;
    /** English; translated when drawn. */
    name: string;
    color: string;
    icon: ComponentType<{ size?: number }>;
}

export const PLACE_TYPES: PlaceType[] = [
    { id: "city", name: "City", color: "#2c6aa8", icon: IconCity },
    { id: "village", name: "Village", color: "#a0622d", icon: IconVillage },
    { id: "castle", name: "Castle", color: "#5f6774", icon: IconCastle },
    { id: "building", name: "Building", color: "#7b6f5f", icon: IconBuilding },
    { id: "region", name: "Region", color: "#8a4f9e", icon: IconRegion },
    { id: "forest", name: "Forest", color: "#2f7d4b", icon: IconForest },
    { id: "mountain", name: "Mountain", color: "#6d6250", icon: IconMountain },
    { id: "water", name: "Sea, river or lake", color: "#1f7f93", icon: IconWaves },
    { id: "island", name: "Island", color: "#b07a12", icon: IconIsland },
    { id: "cave", name: "Cave", color: "#54473b", icon: IconCave },
    { id: "ruins", name: "Ruins", color: "#8d6f4d", icon: IconRuins },
    { id: "temple", name: "Sacred place", color: "#9c2442", icon: IconTemple },
    { id: "world", name: "World", color: "#4650a8", icon: IconPlanet },
];

export const findPlaceType = (id: string): PlaceType | undefined => PLACE_TYPES.find((p) => p.id === id);
