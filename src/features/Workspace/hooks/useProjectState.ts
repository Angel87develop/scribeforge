/// The open project as the workspace sees it: the binder tree, selection,
/// expanded rows, the status line, and the handlers that change document
/// content. Also wires the wiki links to the binder.

import { useCallback, useEffect, useRef, useState, type MutableRefObject } from "react";
import {
    api,
    type CurrentProjectDto,
    type DocumentMetaDto,
    type RichDoc,
} from "../../../shared/ipc";
import { t } from "../../../shared/i18n";
import { setLinkFollower, setLinkTargets } from "../../Editor/WikiLinks";
import { isRootKind } from "../model";

interface Deps {
    pendingSavesRef: MutableRefObject<Set<Promise<unknown>>>;
    scheduleGoals: () => void;
    refreshGoals: () => void;
}

export function useProjectState({ pendingSavesRef, scheduleGoals, refreshGoals }: Deps) {
    const [project, setProject] = useState<CurrentProjectDto | null>(null);
    const [binder, setBinder] = useState<DocumentMetaDto[]>([]);
    const [expanded, setExpanded] = useState<Set<string>>(new Set());
    const [selectedId, setSelectedId] = useState<string | null>(null);
    const [selectedKind, setSelectedKind] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [status, setStatus] = useState<string>("");
    /** Bumped when text changes outside the editors, so every pane reloads. */
    const [reloadToken, setReloadToken] = useState(0);

    const refresh = useCallback(async () => {
        try {
            const p = await api.getCurrentProject();
            setProject(p);
            setBinder(p.binder);
            setExpanded((prev) => {
                const next = new Set<string>();
                for (const d of p.binder) {
                    // Documents with sub-documents expand too.
                    if (prev.has(d.id)) next.add(d.id);
                    if (isRootKind(d.kind)) next.add(d.id);
                }
                return next;
            });
            if (selectedId && !p.binder.some((d) => d.id === selectedId)) {
                setSelectedId(null);
                setSelectedKind(null);
            }
        } catch (e) {
            setError(String(e));
        }
    }, [selectedId]);

    const binderRef = useRef(binder);
    binderRef.current = binder;

    /** Also opens the folders it is in, so that the binder shows it. */
    const selectDoc = useCallback((id: string, kind: string) => {
        setSelectedId(id);
        setSelectedKind(kind);
        const parents = new Map(binderRef.current.map((d) => [d.id, d.parent]));
        setExpanded((prev) => {
            const closed: string[] = [];
            for (let up = parents.get(id); up; up = parents.get(up)) if (!prev.has(up)) closed.push(up);
            return closed.length > 0 ? new Set([...prev, ...closed]) : prev;
        });
    }, []);

    const toggleExpand = useCallback((id: string) => {
        setExpanded((prev) => {
            const next = new Set(prev);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
        });
    }, []);

    // Wiki links: targets follow the binder; Ctrl+click opens them.
    useEffect(() => {
        setLinkTargets(
            binder
                .filter((d) => !d.in_trash && !isRootKind(d.kind))
                .map((d) => ({ id: d.id, title: d.title, kind: d.kind, sheet: d.sheet_kind })),
        );
    }, [binder]);

    useEffect(() => {
        setLinkFollower(async (title, target) => {
            if (target) {
                selectDoc(target.id, target.kind);
                return;
            }
            const research = binder.find((d) => d.kind === "research_root");
            if (!research || !confirm(t("No document is called “{title}”. Create it in Research?", { title }))) return;
            try {
                const meta = await api.createDocument(research.id, "research", title);
                await refresh();
                selectDoc(meta.id, meta.kind);
            } catch (e) {
                setError(String(e));
            }
        });
        return () => setLinkFollower(null);
    }, [binder, selectDoc, refresh]);

    // Content from the editor (debounced inside RichTextEditor).
    const handleContentChanged = useCallback(
        async (id: string, rich: RichDoc, words: number) => {
            // Optimistic word-count update for the binder row.
            setBinder((prev) => prev.map((m) => (m.id === id ? { ...m, word_count: words } : m)));
            const saving = api.updateDocument({ id, content: rich });
            pendingSavesRef.current.add(saving);
            try {
                await saving;
                scheduleGoals();
            } catch (e) {
                setError(String(e));
            } finally {
                pendingSavesRef.current.delete(saving);
            }
        },
        [scheduleGoals, pendingSavesRef],
    );

    const handleTitleChanged = useCallback(async (id: string, title: string) => {
        setBinder((prev) => prev.map((m) => (m.id === id ? { ...m, title } : m)));
        const saving = api.updateDocument({ id, title });
        pendingSavesRef.current.add(saving);
        try {
            await saving;
        } catch (e) {
            setError(String(e));
        } finally {
            pendingSavesRef.current.delete(saving);
        }
    }, []);

    /** Text changed outside the editors: reload panes, inspector, binder. */
    const textReplaced = useCallback(() => {
        setReloadToken((n) => n + 1);
        refreshGoals();
    }, [refreshGoals]);

    return {
        project,
        setProject,
        binder,
        setBinder,
        expanded,
        setExpanded,
        selectedId,
        setSelectedId,
        selectedKind,
        setSelectedKind,
        selectDoc,
        toggleExpand,
        error,
        setError,
        status,
        setStatus,
        reloadToken,
        setReloadToken,
        refresh,
        textReplaced,
        handleContentChanged,
        handleTitleChanged,
    };
}
