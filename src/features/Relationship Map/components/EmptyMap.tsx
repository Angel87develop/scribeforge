/// What is said while there are no cards or anything else on the map.

import { t } from "../../../shared/i18n";
import { useSubject } from "../lib/subjects";

/** `left` is what the panel covers. Without `onAdd` nothing can be added. */
export function EmptyMap({ left, onAdd }: { left: number; onAdd: (() => void) | undefined }) {
    const { icon: Icon, words } = useSubject();
    return (
        <div className="rm-empty" style={{ left }}>
            <Icon size={34} />
            <h2>{t(words.emptyTitle)}</h2>
            <p>{t(words.emptyText)}</p>
            {onAdd && (
                <button type="button" className="primary" onClick={onAdd}>
                    {t(words.emptyButton)}
                </button>
            )}
        </div>
    );
}
