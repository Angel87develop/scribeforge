/// What a kind of relationship, or of connection between places, is made of.

export interface Suggestion {
    /** English; translated when drawn. */
    label: string;
    /** What the other one is, when it is something else. */
    back?: string;
    /** Only in one direction: "in love with". */
    oneWay?: boolean;
}

export interface Kind {
    id: string;
    name: string;
    color: string;
    suggestions: Suggestion[];
}

/** The last one of every list, for what fits in no other. */
export const OTHER: Kind = { id: "other", name: "Other", color: "#7a7266", suggestions: [] };
