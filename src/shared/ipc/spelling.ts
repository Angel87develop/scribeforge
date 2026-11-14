/// Spelling and the personal dictionary.
///
/// Mirrors `src-tauri/src/commands/spelling.rs`.

import { invoke } from "@tauri-apps/api/core";

export interface SpellingDto {
    /** "es", "en", "es,en" or "off". */
    language: string;
    dictionary: string[];
}

export const spellingApi = {
    // Spelling
    getSpelling: (): Promise<SpellingDto> => invoke("get_spelling"),
    setSpellLanguage: (language: string): Promise<SpellingDto> =>
        invoke("set_spell_language", { language }),
    addToDictionary: (word: string): Promise<SpellingDto> => invoke("add_to_dictionary", { word }),
    removeFromDictionary: (word: string): Promise<SpellingDto> =>
        invoke("remove_from_dictionary", { word }),
    /** Resolves to the misspelled words among `words`. */
    spellCheck: (words: string[]): Promise<string[]> => invoke("spell_check", { words }),
    spellSuggest: (word: string): Promise<string[]> => invoke("spell_suggest", { word }),
};
