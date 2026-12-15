/// What is said while the story has no family.

import { t } from "../../../shared/i18n";
import type { CharacterDto } from "../../../shared/ipc";
import { IconFamilyTree } from "../../../shared/ui/Icons";
import { CharacterAvatar } from "../../Characters/components/CharacterAvatar";

interface Props {
    /** What the panel covers. */
    left: number;
    characters: CharacterDto[];
    onPick: (id: string) => void;
    /** Absent when nothing can be added. */
    onAdd?: () => void;
}

const FIRST = ["protagonist", "antagonist"];
const MOST = 6;

export function EmptyTree({ left, characters, onPick, onAdd }: Props) {
    const rank = (c: CharacterDto) => (FIRST.indexOf(c.role) + 1 || FIRST.length + 1) * 1e6 - c.total;
    const first = [...characters].sort((a, b) => rank(a) - rank(b)).slice(0, MOST);
    return (
        <div className="rm-empty" style={{ left }}>
            <IconFamilyTree size={38} />
            <h2>{t("Where do they come from?")}</h2>
            <p>{t("Begin with somebody and give them parents, siblings, a partner or children. The tree arranges itself, and each tie is also in their sheets and on the relationship map.")}</p>
            {onAdd && first.length > 0 && (
                <div className="ft-first">
                    {first.map((c) => (
                        <button key={c.id} type="button" onClick={() => onPick(c.id)}>
                            <CharacterAvatar character={c} size={54} />
                            <span>{c.name}</span>
                        </button>
                    ))}
                </div>
            )}
            {onAdd && !first.length && (
                <button type="button" className="primary" onClick={onAdd}>
                    {t("Add the first character")}
                </button>
            )}
        </div>
    );
}
