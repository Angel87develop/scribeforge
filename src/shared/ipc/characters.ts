/// Characters: their names, colours, portraits and appearances.
///
/// Mirrors `src-tauri/src/commands/characters.rs`.

import { invoke } from "@tauri-apps/api/core";

/** The part of a picture shown in the circle. */
export interface PortraitView {
    /** Point of the image at the centre, as a fraction of its width. */
    x: number;
    /** The same, for its height. */
    y: number;
    /** 1 = the shorter side fills the circle. */
    zoom: number;
}

export interface Portrait extends PortraitView {
    id: string;
}

export interface CharacterDto {
    /** Id of the character's sheet document. */
    id: string;
    name: string;
    color: string;
    aliases: string[];
    /** Every name that counts as this character in the text. */
    names: string[];
    portrait: Portrait | null;
    /** Part in the story: "protagonist", "antagonist"…; empty for none. */
    role: string;
    /** The number in the "Age" field of the sheet, if there is one. */
    age: number | null;
    /** Times the character is named in the manuscript. */
    total: number;
    /** The same, by document id. */
    by_document: Record<string, number>;
}

/** What to change in the picture of a character or a place. */
export interface PortraitChange {
    /** A new one, as a data URL. */
    portrait?: string;
    portrait_view?: PortraitView;
    remove_portrait?: boolean;
}

export interface UpdateCharacterArgs extends PortraitChange {
    id: string;
    name?: string;
    color?: string;
    aliases?: string[];
    role?: string;
}

export const characterApi = {
    listCharacters: (): Promise<CharacterDto[]> => invoke("list_characters"),
    updateCharacter: (args: UpdateCharacterArgs): Promise<CharacterDto[]> => invoke("update_character", { args }),
    /** The whole picture of a character or a place, as a data URL. */
    getCharacterPortrait: (id: string): Promise<string> => invoke("get_character_portrait", { id }),
};
