/// The pages two by two, as an open book shows them: the first one is alone on
/// the right, and then each even page faces the next one.

export type Side = "left" | "right";

/** Which pages an opening shows, from 0. `null` where there is none. */
export function pagesOf(spread: number, count: number): [number | null, number | null] {
    const left = spread * 2 - 1;
    const right = spread * 2;
    return [left >= 0 && left < count ? left : null, right < count ? right : null];
}

export function spreadOf(page: number): number {
    return Math.floor((page + 1) / 2);
}

/** How many openings a book has. */
export function spreadCount(pages: number): number {
    return Math.floor(pages / 2) + 1;
}
