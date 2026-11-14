/// Project search, find and replace.
///
/// Mirrors `src-tauri/src/commands/search.rs`.

import { invoke } from "@tauri-apps/api/core";

export interface SearchHitDto {
    document_id: string;
    title: string;
    kind: string;
    in_trash: boolean;
    excerpt: string;
    field: string;
}

export interface FindOptions {
    query: string;
    regex: boolean;
    case_sensitive: boolean;
    whole_word: boolean;
    in_text: boolean;
    in_titles: boolean;
    in_synopsis: boolean;
    in_notes: boolean;
    /** Limit to these documents; empty searches the whole project. */
    documents: string[];
}

export interface FindMatch {
    id: string;
    document_id: string;
    document_title: string;
    field: "text" | "title" | "synopsis" | "notes";
    before: string;
    matched: string;
    replacement: string | null;
    after: string;
}

export interface FindResult {
    matches: FindMatch[];
    documents: number;
    truncated: boolean;
}

export interface ReplaceResult {
    replaced: number;
    documents: string[];
}

export const searchApi = {
    searchProject: (query: string): Promise<SearchHitDto[]> =>
        invoke("search_project", { query }),
    // Find and replace
    findInProject: (options: FindOptions, replacement?: string | null): Promise<FindResult> =>
        invoke("find_in_project", { options, replacement }),
    /** Replaces the listed match ids (every match when `ids` is null). */
    replaceInProject: (options: FindOptions, replacement: string, ids: string[] | null): Promise<ReplaceResult> =>
        invoke("replace_in_project", { options, replacement, ids }),
};
