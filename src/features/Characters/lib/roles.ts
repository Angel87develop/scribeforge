/// The part a character has in the story.

export interface Role {
    id: string;
    /** English; translated when drawn. */
    name: string;
    color: string;
}

export const ROLES: Role[] = [
    { id: "protagonist", name: "Protagonist", color: "#2f7d5b" },
    { id: "main", name: "Main character", color: "#2c6aa8" },
    { id: "secondary", name: "Secondary", color: "#7b6f5f" },
    { id: "antagonist", name: "Antagonist", color: "#9c2442" },
    { id: "neutral", name: "Neutral", color: "#5f6774" },
    { id: "minor", name: "Minor character", color: "#94836a" },
];

export const findRole = (id: string): Role | undefined => ROLES.find((r) => r.id === id);
