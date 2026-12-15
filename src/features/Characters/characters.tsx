/// The characters of the open project, shared through React context by the
/// Characters panel and whatever else shows them.
///
/// The backend counts the names; the list is fetched again shortly after
/// anything in the binder changes (text saved, sheet added, item moved to the
/// Trash), and the editors are given the names to mark.

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type MutableRefObject } from "react";
import { api, type CharacterDto, type DocumentMetaDto, type UpdateCharacterArgs } from "../../shared/ipc";
import { t } from "../../shared/i18n";
import { setNamedCharacters } from "../Editor/CharacterMarks";
import { sheetFolder } from "../Sheets/sheetFolder";
import { currentKind } from "../Sheets/lib/kinds";
import { createSheet } from "../Sheets/sheetTemplates";
import { chapterOf } from "./lib/chapter";

interface CharactersValue {
    /** Oldest first; null until loaded. */
    characters: CharacterDto[] | null;
    /** The chapter being written: the selected one, or the last selected
     *  while something outside the manuscript is open. */
    chapter: DocumentMetaDto | null;
    /** True when the character was added. */
    add: (name: string) => Promise<boolean>;
    /** The same, with the id of its sheet; null when it was not. */
    create: (name: string) => Promise<string | null>;
    /** True when the change was stored. */
    update: (args: UpdateCharacterArgs) => Promise<boolean>;
}

const CharactersContext = createContext<CharactersValue>({
    characters: null,
    chapter: null,
    add: async () => false,
    create: async () => null,
    update: async () => false,
});

/** Wait after a change before counting again. */
const RECOUNT_MS = 300;

interface Props {
    children: React.ReactNode;
    binder: DocumentMetaDto[];
    selectedId: string | null;
    /** Text still on its way to the backend. */
    pendingSavesRef: MutableRefObject<Set<Promise<unknown>>>;
    onRefresh: () => Promise<void>;
    onError: (msg: string) => void;
}

export function CharactersProvider({ children, binder, selectedId, pendingSavesRef, onRefresh, onError }: Props) {
    const [characters, setCharacters] = useState<CharacterDto[] | null>(null);
    /** Counts requests, so a slow answer never replaces a newer one. */
    const request = useRef(0);

    const take = useCallback((list: CharacterDto[]) => {
        request.current++;
        setCharacters(list);
        setNamedCharacters(list);
    }, []);

    useEffect(() => {
        if (binder.length === 0) return;
        const timer = window.setTimeout(
            async () => {
                await Promise.allSettled([...pendingSavesRef.current]);
                const mine = ++request.current;
                try {
                    const list = await api.listCharacters();
                    if (mine === request.current) take(list);
                } catch (e) {
                    onError(String(e));
                }
            },
            request.current === 0 ? 0 : RECOUNT_MS,
        );
        return () => window.clearTimeout(timer);
    }, [binder, pendingSavesRef, take, onError]);

    useEffect(() => () => setNamedCharacters([]), []);

    const current = useMemo(() => chapterOf(binder, selectedId), [binder, selectedId]);
    const lastChapter = useRef<string | null>(null);
    if (current) lastChapter.current = current.id;
    const chapter = current ?? binder.find((d) => d.id === lastChapter.current && !d.in_trash) ?? null;

    const create = useCallback(
        async (name: string) => {
            const clean = name.trim().replace(/\s+/g, " ");
            if (!clean) return null;
            if (characters?.some((c) => c.name.toLowerCase() === clean.toLowerCase())) {
                onError(t("There is already a character called “{name}”.", { name: clean }));
                return null;
            }
            try {
                const kind = await currentKind("character");
                const id = await createSheet(binder, await sheetFolder(binder, kind), kind, clean);
                await onRefresh();
                return id;
            } catch (e) {
                onError(String(e));
                return null;
            }
        },
        [binder, characters, onRefresh, onError],
    );
    const add = useCallback(async (name: string) => (await create(name)) !== null, [create]);

    const update = useCallback(
        async (args: UpdateCharacterArgs) => {
            try {
                take(await api.updateCharacter(args));
                await onRefresh();
                return true;
            } catch (e) {
                onError(String(e));
                return false;
            }
        },
        [take, onRefresh, onError],
    );

    const value = useMemo(() => ({ characters, chapter, add, create, update }), [characters, chapter, add, create, update]);
    return <CharactersContext.Provider value={value}>{children}</CharactersContext.Provider>;
}

export function useCharacters(): CharactersValue {
    return useContext(CharactersContext);
}
