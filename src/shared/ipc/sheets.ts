/// The sheets of every kind and the types that the user makes.
///
/// Mirrors `src-tauri/src/sheets/` and `src-tauri/src/commands/sheets.rs`.

import { invoke } from "@tauri-apps/api/core";
import type { Portrait, PortraitChange } from "./characters";
import type { SheetField } from "./documents";

/** How a field is written: as text, from a list, yes or no, or from 1 to 5.
 *  The value is text in any case. */
export type FieldKind = "" | "choice" | "check" | "level";

export interface FieldSpec {
    label: string;
    kind?: FieldKind;
    /** What to choose from. */
    options?: string[];
}

/** Those of characters and places only hold their fields. */
export interface SheetType {
    /** The kind of its sheets. */
    id: string;
    /** "Object". */
    name: string;
    /** "Objects". */
    plural: string;
    icon: string;
    /** CSS hex colour. */
    color: string;
    fields: FieldSpec[];
}

export interface SheetDto {
    /** Id of the document. */
    id: string;
    name: string;
    /** "character", "place", the id of a type or "other". */
    kind: string;
    /** Empty for the one of its type. */
    color: string;
    picture: Portrait | null;
    /** The part of a character in the story, or the type of a place. */
    tag: string;
    fields: SheetField[];
    /** How many relationships it has. */
    relations: number;
}

export interface SheetsDto {
    types: SheetType[];
    /** Outside the Trash, oldest first. */
    sheets: SheetDto[];
}

/** What to change on a sheet that is neither a character nor a place. */
export interface UpdateSheetLookArgs extends PortraitChange {
    id: string;
    name?: string;
    /** Empty for the one of its type. */
    color?: string;
}

export const sheetApi = {
    getSheets: (): Promise<SheetsDto> => invoke("get_sheets"),
    /** `renamed`: fields with another name, the old one first; `removed`: the
     *  ones that are gone. The sheets of the type follow. */
    saveSheetType: (sheetType: SheetType, renamed: [string, string][], removed: string[]): Promise<SheetsDto> =>
        invoke("save_sheet_type", { sheetType, renamed, removed }),
    deleteSheetType: (id: string): Promise<SheetsDto> => invoke("delete_sheet_type", { id }),
    updateSheetLook: (args: UpdateSheetLookArgs): Promise<SheetsDto> => invoke("update_sheet_look", { args }),
    setSheetField: (id: string, label: string, value: string): Promise<SheetsDto> => invoke("set_sheet_field", { id, label, value }),
};
