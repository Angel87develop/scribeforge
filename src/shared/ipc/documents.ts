/// Documents: the binder tree, document content and rich text.
///
/// Mirrors `src-tauri/src/commands/documents.rs`.

import { invoke } from "@tauri-apps/api/core";
import type { CardPos } from "./organization";
import type { TextImage } from "./text-images";

export interface DocumentMetaDto {
    id: string;
    title: string;
    kind:
        | "folder"
        | "document"
        | "draft_root"
        | "research_root"
        | "trash_root"
        | "research";
    parent: string | null;
    order: number;
    synopsis: string;
    /** Corkboard card title; empty means "use the document title". */
    card_title: string;
    /** Custom binder icon id (see DocIcons); empty means the default icon. */
    icon: string;
    status: string;
    labels: string[];
    word_count: number;
    /** Word-count target; 0 means none. */
    word_goal: number;
    /** "character", "place"… when the document has a sheet. */
    sheet_kind: string | null;
    /** Position on a freeform corkboard. */
    card_pos: CardPos | null;
    created_at: string;
    modified_at: string;
    in_trash: boolean;
}

export interface ParaAttrs {
    style?: string;
    align?: "left" | "center" | "right" | "justify";
    line_height?: number;
    space_before?: number;
    space_after?: number;
    indent_left?: number;
    indent_right?: number;
    indent_first?: number;
}

export type Mark =
    | { type: "bold" }
    | { type: "italic" }
    | { type: "underline" }
    | { type: "strikethrough" }
    | { type: "code_span" }
    | { type: "link"; href: string }
    | { type: "font_family"; family: string }
    | { type: "font_size"; pt: number }
    | { type: "color"; hex: string }
    | { type: "highlight"; hex: string }
    | { type: "comment"; id: string };

export interface RichSpan {
    text: string;
    marks?: Mark[];
    /** A picture inside the sentence. Such a span has no text. */
    image?: TextImage;
}

/** Blocks of type "image" have the fields of their picture. */
export interface RichBlock extends Partial<TextImage> {
    type: string;
    attrs?: ParaAttrs;
    spans?: RichSpan[];
    level?: number;
    items?: { spans?: RichSpan[] }[];
    text?: string;
    /** Dividers (scene breaks) and quotes: id of the design, absent for the
     *  first one. */
    design?: string;
}

export interface RichDoc {
    blocks: RichBlock[];
}

/** A margin comment; its anchor is a `comment` mark in the text. */
export interface CommentDto {
    id: string;
    text: string;
    resolved: boolean;
    created_at: string;
    modified_at: string;
}

export interface DocumentDto {
    id: string;
    title: string;
    kind: DocumentMetaDto["kind"];
    content: RichDoc;
    synopsis: string;
    notes: string;
    labels: string[];
    status: string;
    word_count: number;
    word_goal: number;
    comments: CommentDto[];
    sheet: Sheet | null;
    created_at: string;
    modified_at: string;
}

export interface SheetField {
    label: string;
    value: string;
}

/** The rest of a relationship between characters is read and changed through
 *  the relationship map (see `relationships.ts`). */
export interface SheetRelation {
    target: string;
    label: string;
}

/** Structured fields of a character or place sheet. */
export interface Sheet {
    kind: string;
    fields: SheetField[];
    relations: SheetRelation[];
}

export interface UpdateDocumentArgs {
    id: string;
    title?: string;
    content?: RichDoc;
    synopsis?: string;
    card_title?: string;
    icon?: string;
    notes?: string;
    labels?: string[];
    status?: string;
    word_goal?: number;
    comments?: CommentDto[];
    sheet?: Sheet;
    remove_sheet?: boolean;
    card_pos?: CardPos;
    clear_card_pos?: boolean;
}

export const documentApi = {
    getDocument: (id: string): Promise<DocumentDto> =>
        invoke("get_document", { id }),
    createDocument: (
        parent: string,
        kind: "document" | "folder" | "research",
        title?: string,
    ): Promise<DocumentMetaDto> =>
        invoke("create_document", { parent, kind, title }),
    renameDocument: (id: string, title: string): Promise<DocumentMetaDto> =>
        invoke("rename_document", { id, title }),
    duplicateDocument: (id: string): Promise<DocumentMetaDto> =>
        invoke("duplicate_document", { id }),
    moveDocument: (id: string, newParent: string, index?: number): Promise<void> =>
        invoke("move_document", { id, newParent, index }),
    moveToTrash: (id: string): Promise<void> => invoke("move_to_trash", { id }),
    restoreFromTrash: (id: string): Promise<DocumentMetaDto> =>
        invoke("restore_from_trash", { id }),
    purgeDocument: (id: string): Promise<void> => invoke("purge_document", { id }),
    emptyTrash: (): Promise<number> => invoke("empty_trash"),
    updateDocument: (args: UpdateDocumentArgs): Promise<DocumentDto> =>
        invoke("update_document", { args }),
};
