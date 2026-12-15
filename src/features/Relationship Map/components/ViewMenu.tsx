/// What is drawn on the map and on what background.

import { t } from "../../../shared/i18n";
import type { Relationship } from "../../../shared/ipc";
import { IconEye, IconEyeOff } from "../../../shared/ui/Icons";
import { BACKGROUNDS } from "../lib/backgrounds";
import { findKind, withUsed } from "../lib/kinds";
import { useSubject } from "../lib/subjects";
import type { Filters } from "../hooks/useScene";

interface Props {
    relationships: Relationship[];
    filters: Filters;
    onFilters: (filters: Filters) => void;
    background: string;
    /** Absent when the map cannot be changed. */
    onBackground?: (id: string) => void;
}

export function ViewMenu({ relationships, filters, onFilters, background, onBackground }: Props) {
    const { kinds: all, words } = useSubject();
    const kinds = withUsed(all, relationships);
    const { hiddenKinds } = filters;
    const switches = [
        { key: "labels", name: t(words.lineNames) },
        { key: "everybody", name: t(words.loose) },
        { key: "board", name: t("Notes, pictures and drawings") },
    ] as const;
    const toggle = (kind: string) =>
        onFilters({
            ...filters,
            hiddenKinds: hiddenKinds.includes(kind) ? hiddenKinds.filter((k) => k !== kind) : [...hiddenKinds, kind],
        });
    return (
        <div className="rm-view">
            <h3>{t(words.lines)}</h3>
            {kinds.map((k) => {
                const hidden = hiddenKinds.includes(k.id);
                return (
                    <button key={k.id} type="button" role="switch" aria-checked={!hidden} onClick={() => toggle(k.id)}>
                        <i style={{ background: k.color }} />
                        <span>{t(k.name)}</span>
                        <small>{relationships.filter((r) => findKind(r.kind).id === k.id).length}</small>
                        {hidden ? <IconEyeOff size={14} /> : <IconEye size={14} />}
                    </button>
                );
            })}
            <h3>{t("Show")}</h3>
            {switches.map(({ key, name }) => (
                <label key={key}>
                    <input type="checkbox" checked={filters[key]} onChange={(e) => onFilters({ ...filters, [key]: e.target.checked })} />
                    {name}
                </label>
            ))}
            {onBackground && (
                <>
                    <h3>{t("Background")}</h3>
                    <div className="rm-backgrounds" role="radiogroup" aria-label={t("Background")}>
                        {BACKGROUNDS.map((b) => (
                            <button
                                key={b.id}
                                type="button"
                                role="radio"
                                aria-checked={background === b.id}
                                title={t(b.name)}
                                aria-label={t(b.name)}
                                onClick={() => onBackground(b.id)}
                            >
                                <i className="rm-ground" data-ground={b.id} />
                            </button>
                        ))}
                    </div>
                </>
            )}
        </div>
    );
}
