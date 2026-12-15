/// Times and problems written for the panels.

import { t } from "../../../shared/i18n";
import { nameOfDay } from "./calendar";
import { shortNumber } from "./distance";
import type { Calendar } from "./model";
import type { Trouble } from "./travel";

/** "5 h", "3,5 days". */
export function shortTime(days: number, language: string): string {
    if (days < 0.01) return t("no time");
    if (days < 1) return t("{n} h", { n: shortNumber(Math.max(0.5, Math.round(days * 48) / 2), language) });
    const n = Math.round(days * 10) / 10;
    return n === 1 ? t("1 day") : t("{n} days", { n: shortNumber(n, language) });
}

export const dayName = (day: number, calendar: Calendar, yearless: boolean, language: string) =>
    nameOfDay(day, calendar, yearless, language, {
        day: (n) => t("Day {n}", { n }),
        date: (d, month, year) => (year === null ? t("{day} {month}", { day: d, month }) : t("{day} {month} {year}", { day: d, month, year })),
    });

/** What is wrong, in a sentence. */
export function tell(trouble: Trouble, unit: string, language: string): string {
    const { kind, from, to, needed, given, mode, distance } = trouble;
    const names = { from: from.title || t("Untitled event"), to: to.title || t("Untitled event") };
    if (kind === "before") return t("“{to}” happens before “{from}”, but the journey goes the other way.", names);
    const values = {
        ...names,
        distance: `${shortNumber(distance, language)} ${unit}`.trim(),
        mode: t(mode.name).toLocaleLowerCase(language),
        needed: shortTime(needed, language),
        given: shortTime(Math.max(0, given), language),
    };
    return trouble.journey
        ? t("From “{from}” to “{to}” there are {distance}: {mode} it takes {needed}, and the story gives {given}.", values)
        : t("From “{from}” to “{to}” there are {distance} in a straight line: {mode} it takes {needed}, and the story gives {given}.", values);
}
