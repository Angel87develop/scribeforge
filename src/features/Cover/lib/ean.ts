/// The bars of an ISBN (EAN-13), as the shops read them.

const L = ["0001101", "0011001", "0010011", "0111101", "0100011", "0110001", "0101111", "0111011", "0110111", "0001011"];
/** Which of the first six digits are written with the even set. */
const SETS = ["LLLLLL", "LLGLGG", "LLGGLG", "LLGGGL", "LGLLGG", "LGGLLG", "LGGGLL", "LGLGLG", "LGLGGL", "LGGLGL"];

const flip = (bits: string) => [...bits].map((b) => (b === "0" ? "1" : "0")).join("");
const back = (bits: string) => [...bits].reverse().join("");

export const digitsOf = (isbn: string) => isbn.replace(/[\s-]/g, "").toUpperCase();

const checkDigit = (twelve: string) => String((10 - ([...twelve].reduce((sum, d, i) => sum + Number(d) * (i % 2 ? 3 : 1), 0) % 10)) % 10);

export type IsbnState = "empty" | "short" | "wrong" | "right";

/** Whether an ISBN is complete and its last digit is the right one. */
export function checkIsbn(isbn: string): IsbnState {
    const digits = digitsOf(isbn);
    if (!digits) return "empty";
    if (/^\d{9}[\dX]$/.test(digits)) {
        const sum = [...digits].reduce((s, d, i) => s + (d === "X" ? 10 : Number(d)) * (10 - i), 0);
        return sum % 11 === 0 ? "right" : "wrong";
    }
    if (!/^\d{13}$/.test(digits)) return /^\d{0,12}X?$/.test(digits) ? "short" : "wrong";
    return /^97[89]/.test(digits) && checkDigit(digits.slice(0, 12)) === digits[12] ? "right" : "wrong";
}

/** The thirteen digits; an old ISBN of ten gets its new beginning. */
export function thirteen(isbn: string): string | null {
    if (checkIsbn(isbn) !== "right") return null;
    const digits = digitsOf(isbn);
    if (digits.length === 13) return digits;
    const twelve = `978${digits.slice(0, 9)}`;
    return twelve + checkDigit(twelve);
}

export interface Bars {
    /** Each bar: where it begins and how wide it is, in modules of 95. */
    bars: { at: number; width: number; long: boolean }[];
    digits: string;
}

export const MODULES = 95;

export function ean13(digits: string): Bars {
    const sets = SETS[Number(digits[0])];
    const left = [...digits.slice(1, 7)].map((d, i) => (sets[i] === "L" ? L[Number(d)] : back(flip(L[Number(d)]))));
    const right = [...digits.slice(7)].map((d) => flip(L[Number(d)]));
    const bits = `101${left.join("")}01010${right.join("")}101`;
    const bars: Bars["bars"] = [];
    for (let i = 0; i < bits.length; i++) {
        if (bits[i] === "0") continue;
        let width = 1;
        while (bits[i + width] === "1") width++;
        // The ones at the ends and in the middle go down to the numbers.
        bars.push({ at: i, width, long: i < 3 || (i >= 45 && i < 50) || i >= 92 });
        i += width;
    }
    return { bars, digits };
}
