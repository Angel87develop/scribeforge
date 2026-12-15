/// What the panels on the right have in common.

import type { ReactNode } from "react";
import { t } from "../../../shared/i18n";
import type { CharacterDto } from "../../../shared/ipc";
import { IconClose } from "../../../shared/ui/Icons";
import { CharacterAvatar } from "../../Characters/components/CharacterAvatar";

export function Panel({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
    return (
        <aside className="rm-float rm-details ft-panel" aria-label={title}>
            <button type="button" className="rm-button rm-details-close" title={t("Close")} aria-label={t("Close")} onClick={onClose}>
                <IconClose size={13} />
            </button>
            {children}
        </aside>
    );
}

/** The circle of somebody; strangers have a question mark. */
export function Face({ person, size }: { person: CharacterDto | undefined; size: number }) {
    if (person) return <CharacterAvatar character={person} size={size} />;
    return (
        <span className="ft-face" style={{ width: size, height: size, fontSize: size * 0.5 }}>
            ?
        </span>
    );
}

interface RowProps {
    person: CharacterDto | undefined;
    /** What they are. */
    word: string | null;
    onSelect: () => void;
    onHover: (on: boolean) => void;
    /** At the end: what can be done with the tie. */
    children?: ReactNode;
}

export function Row({ person, word, onSelect, onHover, children }: RowProps) {
    return (
        <div className="ft-row" onPointerEnter={() => onHover(true)} onPointerLeave={() => onHover(false)}>
            <button type="button" className="ft-who" onClick={onSelect}>
                <Face person={person} size={24} />
                <span>
                    <b>{person?.name ?? t("Unknown")}</b>
                    {word && <small>{word}</small>}
                </span>
            </button>
            {children}
        </div>
    );
}
