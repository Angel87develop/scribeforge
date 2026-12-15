/// The Characters tab of the binder: who is in the story and how often each
/// one is named. "All" counts the whole manuscript; "In Chapter" only the
/// chapter being written, and lists just the characters in it.
///
/// Click a character to edit it; right-click for its sheet, its place on the
/// relationship map or to delete it.

import { useMemo, useState } from "react";
import { api, type CharacterDto, type DocumentMetaDto } from "../../shared/ipc";
import { getLanguage, t, tn } from "../../shared/i18n";
import { IconPlus } from "../../shared/ui/Icons";
import { displayTitle } from "../Binder/binderTree";
import { useCharacters } from "./characters";
import { countIn } from "./lib/chapter";
import { CharacterAvatar } from "./components/CharacterAvatar";
import { CharacterDialog } from "./components/CharacterDialog";
import "./characters.css";

interface Props {
    binder: DocumentMetaDto[];
    onOpenDocument: (id: string, kind: string) => void;
    onShowOnMap: (about: "characters" | "family", id: string) => void;
    onRefresh: () => void;
    onError: (msg: string) => void;
}

type Scope = "all" | "chapter";
const SCOPE_KEY = "sf.characters.scope";

export function CharactersPanel({ binder, onOpenDocument, onShowOnMap, onRefresh, onError }: Props) {
    const { characters, chapter, add } = useCharacters();
    const [scope, setScope] = useState<Scope>(() =>
        localStorage.getItem(SCOPE_KEY) === "chapter" ? "chapter" : "all",
    );
    const [editing, setEditing] = useState<string | null>(null);
    const [menu, setMenu] = useState<{ x: number; y: number; id: string } | null>(null);
    const [draft, setDraft] = useState("");

    const choose = (s: Scope) => {
        localStorage.setItem(SCOPE_KEY, s);
        setScope(s);
    };

    const rows = useMemo(() => {
        const all = characters ?? [];
        const here = chapter ? countIn(binder, chapter, all) : new Map<string, number>();
        return all
            .map((c) => ({ character: c, count: scope === "all" ? c.total : (here.get(c.id) ?? 0) }))
            .filter((r) => scope === "all" || r.count > 0)
            .sort((a, b) => b.count - a.count || a.character.name.localeCompare(b.character.name, getLanguage()));
    }, [characters, scope, chapter, binder]);

    const edited = characters?.find((c) => c.id === editing);
    const openSheet = (id: string) => {
        setEditing(null);
        setMenu(null);
        onOpenDocument(id, binder.find((d) => d.id === id)?.kind ?? "research");
    };

    async function submit() {
        if (await add(draft)) setDraft("");
    }

    async function trash(id: string) {
        setMenu(null);
        try {
            await api.moveToTrash(id);
            onRefresh();
        } catch (e) {
            onError(String(e));
        }
    }

    return (
        <>
            <div className="characters-panel">
                <div className="characters-scope" data-scope={scope} role="tablist" aria-label={t("Characters")}>
                    <button type="button" role="tab" aria-selected={scope === "all"} onClick={() => choose("all")}>
                        {t("All")}
                    </button>
                    <button type="button" role="tab" aria-selected={scope === "chapter"} onClick={() => choose("chapter")}>
                        {t("In Chapter")}
                    </button>
                </div>
                {scope === "chapter" && chapter && (
                    <div className="characters-chapter" title={displayTitle(chapter)}>
                        {displayTitle(chapter)}
                    </div>
                )}

                <div className="characters-list">
                    {characters && rows.length === 0 && (
                        <div className="characters-empty">{emptyText(scope, characters, chapter)}</div>
                    )}
                    {rows.map(({ character: c, count }) => (
                        <button
                            key={c.id}
                            type="button"
                            className={`character-row${count === 0 ? " absent" : ""}`}
                            onClick={() => setEditing(c.id)}
                            onContextMenu={(e) => {
                                e.preventDefault();
                                setMenu({ x: e.clientX, y: e.clientY, id: c.id });
                            }}
                        >
                            <CharacterAvatar character={c} />
                            <span className="character-name">{c.name}</span>
                            <span
                                className="character-count"
                                title={
                                    scope === "all"
                                        ? tn(count, "Named {n} time in the story", "Named {n} times in the story")
                                        : tn(count, "Named {n} time in this chapter", "Named {n} times in this chapter")
                                }
                            >
                                x{count}
                            </span>
                        </button>
                    ))}
                </div>

                <form
                    className="characters-add"
                    onSubmit={(e) => {
                        e.preventDefault();
                        void submit();
                    }}
                >
                    <input
                        type="text"
                        value={draft}
                        placeholder={t("Add a character…")}
                        aria-label={t("Add a character…")}
                        onChange={(e) => setDraft(e.target.value)}
                    />
                    <button type="submit" className="subtle" title={t("Add")} aria-label={t("Add")} disabled={!draft.trim()}>
                        <IconPlus size={14} />
                    </button>
                </form>
            </div>

            {menu && (
                <>
                    <div className="ctx-backdrop" onClick={() => setMenu(null)} />
                    <div className="ctx-menu" style={{ left: menu.x, top: menu.y }}>
                        <button
                            className="ctx-item"
                            onClick={() => {
                                setEditing(menu.id);
                                setMenu(null);
                            }}
                        >
                            {t("Edit…")}
                        </button>
                        <button className="ctx-item" onClick={() => openSheet(menu.id)}>
                            {t("Open sheet")}
                        </button>
                        <button
                            className="ctx-item"
                            onClick={() => {
                                setMenu(null);
                                onShowOnMap("characters", menu.id);
                            }}
                        >
                            {t("See on the relationship map")}
                        </button>
                        <button
                            className="ctx-item"
                            onClick={() => {
                                setMenu(null);
                                onShowOnMap("family", menu.id);
                            }}
                        >
                            {t("See in the family tree")}
                        </button>
                        <div className="ctx-sep" />
                        <button className="ctx-item" onClick={() => void trash(menu.id)}>
                            {t("Move to Trash")}
                        </button>
                    </div>
                </>
            )}

            {edited && (
                <CharacterDialog
                    key={edited.id}
                    character={edited}
                    onOpenSheet={() => openSheet(edited.id)}
                    onClose={() => setEditing(null)}
                    onError={onError}
                />
            )}
        </>
    );
}

function emptyText(scope: Scope, characters: CharacterDto[], chapter: DocumentMetaDto | null): string {
    if (characters.length === 0) {
        return t("Add the characters of your story and their names will be marked as you write.");
    }
    if (scope === "chapter" && !chapter) return t("Open a chapter to see who appears in it.");
    return t("Nobody is named in this chapter yet.");
}
