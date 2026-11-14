/// The text excerpt of each document that has no synopsis yet, shown on its
/// card as a starting point.

import { useEffect, useState } from "react";
import { api, type DocumentMetaDto } from "../../../shared/ipc";
import { EXCERPT_CHARS, isFolderKind, richDocToPlain } from "../lib/cardLayout";

export function useExcerpts(children: DocumentMetaDto[]): Record<string, string> {
    const [excerpts, setExcerpts] = useState<Record<string, string>>({});

    const needExcerpt = children
        .filter((d) => !isFolderKind(d.kind) && !d.synopsis)
        .map((d) => d.id)
        .join(",");

    useEffect(() => {
        if (!needExcerpt) return;
        let cancelled = false;
        Promise.all(
            needExcerpt.split(",").map((id) =>
                api
                    .getDocument(id)
                    .then((d) => [id, richDocToPlain(d.content).slice(0, EXCERPT_CHARS)] as const)
                    .catch(() => [id, ""] as const),
            ),
        ).then((pairs) => {
            if (cancelled) return;
            setExcerpts((prev) => {
                const next = { ...prev };
                for (const [id, text] of pairs) next[id] = text;
                return next;
            });
        });
        return () => {
            cancelled = true;
        };
    }, [needExcerpt]);

    return excerpts;
}
