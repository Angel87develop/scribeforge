/// Project-wide search: a box and the list of hits. Opening a hit selects its
/// document.

import type { SearchHitDto } from "../../../shared/ipc";
import { t } from "../../../shared/i18n";
import { IconSearch } from "../../../shared/ui/Icons";

interface Props {
    query: string;
    onQuery: (q: string) => void;
    hits: SearchHitDto[];
    onClose: () => void;
    onOpen: (id: string) => void;
}

export function SearchOverlay({ query, onQuery, hits, onClose, onOpen }: Props) {
    return (
        <div className="overlay-root" onClick={onClose}>
            <div className="dialog" style={{ minWidth: 520 }} onClick={(e) => e.stopPropagation()}>
                <div className="dialog-header">
                    <IconSearch size={18} />
                    <span className="dialog-title">{t("Search Project")}</span>
                </div>
                <div className="dialog-body">
                    <input
                        type="text"
                        autoFocus
                        placeholder={t("Search titles, content, synopsis, notes…")}
                        value={query}
                        onChange={(e) => onQuery(e.target.value)}
                        style={{ marginBottom: 12 }}
                    />
                    <div className="search-results">
                        {hits.length === 0 && query.trim() && <div className="recent-empty">{t("No results.")}</div>}
                        {hits.map((hit) => (
                            <div key={hit.document_id + hit.field} className="search-result" onClick={() => onOpen(hit.document_id)}>
                                <div className="search-result-title">
                                    {hit.title}
                                    <span className="search-result-field">{hit.field}</span>
                                </div>
                                {hit.excerpt && <div className="search-result-excerpt">{hit.excerpt}</div>}
                            </div>
                        ))}
                    </div>
                </div>
                <div className="dialog-footer">
                    <button onClick={onClose}>{t("Close")}</button>
                </div>
            </div>
        </div>
    );
}
