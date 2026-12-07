/// The project-wide search overlay: the query and its hits.

import { useState } from "react";
import { api, type SearchHitDto } from "../../../shared/ipc";

export function useProjectSearch(onError: (message: string) => void) {
    const [searchOpen, setSearchOpen] = useState(false);
    const [searchQuery, setSearchQuery] = useState("");
    const [searchHits, setSearchHits] = useState<SearchHitDto[]>([]);

    async function runSearch(q: string) {
        if (!q.trim()) {
            setSearchHits([]);
            return;
        }
        try {
            const hits = await api.searchProject(q);
            setSearchHits(hits);
        } catch (e) {
            onError(String(e));
        }
    }

    function changeQuery(q: string) {
        setSearchQuery(q);
        runSearch(q);
    }

    return { searchOpen, setSearchOpen, searchQuery, searchHits, changeQuery };
}
