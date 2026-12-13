/// Which chapter the user is working in, and who appears in it.

import type { CharacterDto, DocumentMetaDto } from "../../../shared/ipc";
import { descendants, isRootKind } from "../../Binder/binderTree";

/** "Chapter 3", "Capítulo uno"… but not a folder called "Chapters". */
const CHAPTER_TITLE = /^\s*(chapter|cap[ií]tulo|cap\.?)\s+\S/i;

/**
 * The chapter a manuscript document belongs to: the nearest item, from the
 * document upwards, titled or labelled as a chapter. Without one, the
 * document itself is taken as the chapter. Null outside the manuscript.
 */
export function chapterOf(binder: DocumentMetaDto[], id: string | null): DocumentMetaDto | null {
    const byId = new Map(binder.map((d) => [d.id, d]));
    const path: DocumentMetaDto[] = [];
    for (let d = id ? byId.get(id) : undefined; d; d = d.parent ? byId.get(d.parent) : undefined) path.push(d);
    if (path.length < 2 || path[path.length - 1].kind !== "draft_root" || path[0].sheet_kind) return null;
    const chapter = path.find(
        (d) => !isRootKind(d.kind) && (CHAPTER_TITLE.test(d.title) || d.labels[0]?.toLowerCase() === "chapter"),
    );
    return chapter ?? path[0];
}

/** Times each character is named in a chapter and everything inside it. */
export function countIn(
    binder: DocumentMetaDto[],
    chapter: DocumentMetaDto,
    characters: CharacterDto[],
): Map<string, number> {
    const ids = [chapter.id, ...descendants(binder, chapter.id).map((r) => r.meta.id)];
    return new Map(characters.map((c) => [c.id, ids.reduce((n, id) => n + (c.by_document[id] ?? 0), 0)]));
}
