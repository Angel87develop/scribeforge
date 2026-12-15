/// Dates and sizes, as they are read in the language of the interface.

import { getLanguage } from "../../../shared/i18n";

/** `2026-12-14` as "14 December 2026". */
export function dayOf(date: string): string {
    const day = new Date(`${date}T12:00:00`);
    return Number.isNaN(day.getTime()) ? "" : day.toLocaleDateString(getLanguage(), { dateStyle: "long" });
}

export function momentOf(date: string): string {
    const day = new Date(date);
    return Number.isNaN(day.getTime()) ? "" : day.toLocaleString(getLanguage(), { dateStyle: "medium", timeStyle: "short" });
}

export function megabytes(bytes: number): string {
    return `${(bytes / 1048576).toLocaleString(getLanguage(), { minimumFractionDigits: 1, maximumFractionDigits: 1 })} MB`;
}
