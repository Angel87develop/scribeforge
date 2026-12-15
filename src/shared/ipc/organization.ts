/// Labels, statuses, collections, links, timeline and corkboard positions.
///
/// Mirrors `src-tauri/src/commands/organization.rs`.

import { invoke } from "@tauri-apps/api/core";
import type { DocumentMetaDto } from "./documents";

export interface CardPos {
    x: number;
    y: number;
}

export interface ColorDef {
    name: string;
    color: string;
}

export interface OrganizationDto {
    labels: ColorDef[];
    statuses: ColorDef[];
}

export interface DefinitionRename {
    kind: "label" | "status";
    from: string;
    to: string;
}

export interface CollectionQuery {
    text: string;
    status: string;
    label: string;
    keyword: string;
    /** "character", "place", "any" or "". */
    sheet: string;
    scope: "manuscript" | "research" | "all";
    documents_only: boolean;
}

export interface Collection {
    id: string;
    name: string;
    color: string;
    kind: "manual" | "search";
    items: string[];
    query: CollectionQuery;
}

export interface LinksDto {
    outgoing: { title: string; target: string | null }[];
    backlinks: { id: string; title: string; via: "link" | "relation"; context: string }[];
}

export interface TimelineEvent {
    id: string;
    title: string;
    date: string;
    time: string;
    description: string;
    track: string;
    color: string;
    document: string | null;
    characters: string[];
    /** Sheet of the place where it happens. */
    place?: string | null;
}

export const organizationApi = {
    // Labels and statuses
    getOrganization: (): Promise<OrganizationDto> => invoke("get_organization"),
    setOrganization: (labels: ColorDef[], statuses: ColorDef[], renames: DefinitionRename[]): Promise<OrganizationDto> =>
        invoke("set_organization", { labelsList: labels, statuses, renames }),
    // Collections
    listCollections: (): Promise<Collection[]> => invoke("list_collections"),
    saveCollection: (collection: Collection): Promise<Collection[]> => invoke("save_collection", { collection }),
    deleteCollection: (id: string): Promise<Collection[]> => invoke("delete_collection", { id }),
    moveCollection: (id: string, index: number): Promise<Collection[]> => invoke("move_collection", { id, index }),
    addToCollection: (id: string, documents: string[]): Promise<Collection[]> =>
        invoke("add_to_collection", { id, documents }),
    removeFromCollection: (id: string, document: string): Promise<Collection[]> =>
        invoke("remove_from_collection", { id, document }),
    collectionItems: (id: string): Promise<DocumentMetaDto[]> => invoke("collection_items", { id }),
    // Links and timeline
    getLinks: (id: string): Promise<LinksDto> => invoke("get_links", { id }),
    getTimeline: (): Promise<TimelineEvent[]> => invoke("get_timeline"),
    saveTimelineEvent: (event: TimelineEvent): Promise<TimelineEvent[]> => invoke("save_timeline_event", { event }),
    deleteTimelineEvent: (id: string): Promise<TimelineEvent[]> => invoke("delete_timeline_event", { id }),
    // Corkboard
    resetCardPositions: (folder: string): Promise<void> => invoke("reset_card_positions", { folder }),
};
