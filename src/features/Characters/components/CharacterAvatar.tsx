/// The circle of a character or a place: the picture, or the initial of the
/// name in its colour while there is none.

import type { CSSProperties, ReactNode } from "react";
import type { CharacterDto } from "../../../shared/ipc";
import { usePortrait } from "../hooks/usePortrait";
import { initialOf, portraitStyle } from "../lib/portrait";
import "../characters.css";

interface Props {
    character: Pick<CharacterDto, "name" | "color" | "portrait">;
    /** Diameter in pixels. */
    size?: number;
    /** Instead of the initial. */
    emblem?: ReactNode;
}

export function CharacterAvatar({ character, size = 28, emblem }: Props) {
    const { name, color, portrait } = character;
    const image = usePortrait(portrait?.id);
    const style = { width: size, height: size, fontSize: size * 0.5, "--character": color } as CSSProperties;
    return (
        <span className="character-avatar" style={style} aria-hidden="true">
            {portrait && image ? (
                <img src={image.url} alt="" draggable={false} style={portraitStyle(image.aspect, portrait)} />
            ) : (
                emblem || initialOf(name)
            )}
        </span>
    );
}
