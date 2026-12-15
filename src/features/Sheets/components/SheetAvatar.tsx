/// The circle of any sheet: its picture, or the initial of a character, the
/// drawing of a place or the emblem of its type.

import type { SheetDto } from "../../../shared/ipc";
import { IconPlace } from "../../../shared/ui/Icons";
import { CharacterAvatar } from "../../Characters/components/CharacterAvatar";
import { findPlaceType } from "../../Places/lib/placeTypes";
import type { SheetKindInfo } from "../lib/kinds";
import { Emblem } from "./Emblem";

interface Props {
    sheet: SheetDto;
    kind: SheetKindInfo;
    size: number;
}

export function SheetAvatar({ sheet, kind, size }: Props) {
    const drawn = Math.round(size * 0.52);
    const Place = findPlaceType(sheet.tag)?.icon ?? IconPlace;
    const emblem = sheet.kind === "character" ? undefined : sheet.kind === "place" ? <Place size={drawn} /> : <Emblem id={kind.icon} size={drawn} />;
    return <CharacterAvatar character={{ name: sheet.name, color: sheet.color || kind.color, portrait: sheet.picture }} size={size} emblem={emblem} />;
}
