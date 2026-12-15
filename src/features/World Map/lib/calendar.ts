/// Story dates are written freely: "2026-05-04", "3 May 1890", "Year 3, Day
/// 12", "Day 5", "12 de Lluvias, año 412". This turns them into days that can
/// be subtracted, with the calendar of every day or with the one of the book.

import type { Calendar } from "./model";

/** From when to when something can have happened, in days. A date without an
 *  hour is the whole day. */
export interface Moment {
    from: number;
    to: number;
    /** Without a year: only comparable with others that have none. */
    yearless: boolean;
}

const plain = (text: string) =>
    text
        .toLocaleLowerCase()
        .normalize("NFD")
        .replace(/\p{M}/gu, "")
        .replace(/ª|º/g, "");

const REAL = [
    ["january", "jan", "enero", "ene"],
    ["february", "feb", "febrero"],
    ["march", "mar", "marzo"],
    ["april", "apr", "abril", "abr"],
    ["may", "mayo"],
    ["june", "jun", "junio"],
    ["july", "jul", "julio"],
    ["august", "aug", "agosto", "ago"],
    ["september", "sep", "sept", "septiembre", "setiembre"],
    ["october", "oct", "octubre"],
    ["november", "nov", "noviembre"],
    ["december", "dec", "diciembre", "dic"],
];

const leap = (y: number) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
const REAL_DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

const ownMonths = (calendar: Calendar) => (calendar.kind === "own" ? calendar.months.filter((m) => m.days > 0) : []);

export const daysIn = (calendar: Calendar, year: number, month: number): number => {
    const own = ownMonths(calendar);
    if (own.length) return own[month]?.days ?? 30;
    return REAL_DAYS[month] + (month === 1 && leap(year) ? 1 : 0);
};
const monthsOf = (calendar: Calendar) => ownMonths(calendar).length || 12;

/** Days from the first one of year 0 until a year begins. */
function untilYear(calendar: Calendar, year: number): number {
    const own = ownMonths(calendar);
    if (own.length) return year * own.reduce((sum, m) => sum + m.days, 0);
    const y = year - 1;
    return year * 365 + Math.floor(y / 4) - Math.floor(y / 100) + Math.floor(y / 400);
}

/** Month and day count from 0. */
function dayNumber(calendar: Calendar, year: number, month: number, day: number): number {
    let sum = untilYear(calendar, year);
    for (let m = 0; m < Math.min(month, monthsOf(calendar)); m++) sum += daysIn(calendar, year, m);
    return sum + day;
}

const after = (text: string, words: string) => {
    const found = new RegExp(`\\b(?:${words})\\.?\\s*(-?\\d+)`).exec(text);
    return found ? +found[1] : null;
};

/** The month that is named, and the text without it. */
function monthIn(text: string, calendar: Calendar): { month: number; rest: string } | null {
    const own = ownMonths(calendar);
    const names = own.length ? own.map((m) => [plain(m.name)]) : REAL;
    let best: { month: number; rest: string } | null = null;
    let longest = 0;
    names.forEach((list, month) => {
        for (const name of list) {
            if (name.length <= longest) continue;
            const found = new RegExp(`(^|[^\\p{L}])${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}])`, "u").exec(text);
            if (!found) continue;
            longest = name.length;
            best = { month, rest: `${text.slice(0, found.index)} # ${text.slice(found.index + found[0].length)}` };
        }
    });
    return best;
}

interface Parts {
    year: number | null;
    month: number | null;
    day: number | null;
}

function partsOf(date: string, calendar: Calendar): Parts | null {
    const text = plain(date);
    const iso = /^\s*(-?\d{1,6})\s*[-/.]\s*(\d{1,2})\s*[-/.]\s*(\d{1,4})/.exec(text);
    if (iso) {
        const [a, b, c] = [+iso[1], +iso[2], +iso[3]];
        // Either the year goes first or it goes last.
        const last = c > 31 || iso[3].length > 2;
        if (!last) return { year: a, month: b - 1, day: c - 1 };
        return b > 12 && a <= 12 ? { year: c, month: a - 1, day: b - 1 } : { year: c, month: b - 1, day: a - 1 };
    }
    let year = after(text, "year|yr|ano|y");
    const named = monthIn(text, calendar);
    const month = named?.month ?? (after(text, "month|mes") === null ? null : after(text, "month|mes")! - 1);
    let day = after(text, "day|dia");
    const week = after(text, "week|semana");
    const numbers = (named?.rest ?? text).match(/-?\d+/g)?.map(Number) ?? [];
    if (named) {
        // The ones that have no word of their own.
        const loose = numbers.filter((n) => n !== year && n !== day);
        const most = Math.max(31, ...ownMonths(calendar).map((m) => m.days));
        for (const n of loose) {
            if (day === null && n > 0 && n <= most) day = n;
            else if (year === null) year = n;
        }
    } else if (year === null && month === null && day === null && week === null) {
        if (!numbers.length) return null;
        if (numbers.length === 1) return numbers[0] > 999 ? { year: numbers[0], month: null, day: null } : { year: null, month: null, day: numbers[0] - 1 };
        if (numbers.length === 2) return { year: null, month: numbers[0] - 1, day: numbers[1] - 1 };
        return { year: numbers[0], month: numbers[1] - 1, day: numbers[2] - 1 };
    }
    if (week !== null) day = (week - 1) * 7 + (day ?? 1);
    return { year, month, day: day === null ? null : day - 1 };
}

const HOURS: [RegExp, number][] = [
    [/midnight|medianoche/, 0],
    [/noon|midday|mediodia/, 12],
    [/dawn|sunrise|daybreak|amanecer|alba|madrugada/, 6],
    [/afternoon|tarde/, 16.5],
    [/dusk|sunset|atardecer|anochecer|ocaso|crepusculo/, 19.5],
    [/evening/, 19.5],
    [/night|noche/, 22],
    [/morning|manana/, 9],
];

function hourOf(time: string): { from: number; to: number } | null {
    const text = plain(time);
    const clock = /(\d{1,2})\s*(?:[:.h]\s*(\d{2}))?\s*([ap])?\.?\s*m?/.exec(text);
    if (clock && /\d/.test(text)) {
        let hour = +clock[1];
        if (clock[3] === "p" && hour < 12) hour += 12;
        if (clock[3] === "a" && hour === 12) hour = 0;
        const at = Math.min(24, hour + (+clock[2] || 0) / 60) / 24;
        return { from: at, to: at };
    }
    const word = HOURS.find(([words]) => words.test(text));
    if (!word) return null;
    return { from: Math.max(0, word[1] - 1.5) / 24, to: Math.min(24, word[1] + 1.5) / 24 };
}

/** Null when the date says nothing that can be counted. */
export function momentOf(date: string, time: string, calendar: Calendar): Moment | null {
    const parts = partsOf(date, calendar);
    if (!parts) return null;
    const { year, month, day } = parts;
    if (year === null && month === null && day === null) return null;
    const y = year ?? 0;
    const start = dayNumber(calendar, y, month ?? 0, day ?? 0);
    let length = 1;
    if (day === null) length = month === null ? untilYear(calendar, y + 1) - untilYear(calendar, y) : daysIn(calendar, y, month);
    const hour = day === null ? null : hourOf(time);
    return { from: start + (hour?.from ?? 0), to: hour ? start + hour.to : start + length, yearless: year === null };
}

/** A day of the story as a date. */
export function nameOfDay(day: number, calendar: Calendar, yearless: boolean, language: string, words: { day: (n: number) => string; date: (day: number, month: string, year: number | null) => string }): string {
    const whole = Math.floor(day + 1e-6);
    const own = ownMonths(calendar);
    // Without years or months of its own, days are only counted.
    if (yearless && !own.length) return words.day(whole + 1);
    const length = own.length ? own.reduce((sum, m) => sum + m.days, 0) : 365.2425;
    let year = Math.floor(whole / length);
    while (untilYear(calendar, year + 1) <= whole) year++;
    while (untilYear(calendar, year) > whole) year--;
    let left = whole - untilYear(calendar, year);
    let month = 0;
    while (month < monthsOf(calendar) - 1 && left >= daysIn(calendar, year, month)) left -= daysIn(calendar, year, month++);
    const name = own.length ? own[month].name : new Date(Date.UTC(2001, month, 15)).toLocaleDateString(language, { month: "long", timeZone: "UTC" });
    return words.date(left + 1, name, yearless ? null : year);
}
