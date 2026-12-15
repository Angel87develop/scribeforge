/// The front as a picture, which is the cover of the e-book. It is drawn here
/// and kept in the project, because the compiler cannot draw it.

import { api, type BookDto } from "../../../shared/ipc";
import { readBitmap } from "../../World Map/lib/assets";
import { picturesOf } from "../engine/paint";
import type { BookNames, Cover } from "./model";
import { frontPicture } from "./print";
import { sheetOf } from "./sheet";

/** The names of the book: its own ones, or the ones of the project. */
export const namesOf = (book: Pick<BookDto, "title" | "author">, project: { name: string; author: string | null }): BookNames => ({
    title: book.title.trim() || project.name,
    author: book.author.trim() || project.author || "",
});

/** Height of the picture that the shops of e-books ask for. */
const TALL = 2560;

export async function keepFront(cover: Cover, book: BookNames, pictures: ReadonlyMap<string, ImageBitmap>): Promise<void> {
    // The front does not depend on the number of pages.
    await api.setCoverFront(await frontPicture(cover, sheetOf(cover, 100), { book, pictures }, TALL, 0.86));
}

/** Draws the front again, with the title and the author that go in the book. */
export async function refreshFront(book: BookNames): Promise<void> {
    const cover = await api.getCover();
    if (!cover) return;
    const pictures = new Map(await Promise.all(picturesOf(cover).map(async (id) => [id, await readBitmap(id)] as const)));
    await keepFront(cover, book, pictures);
    pictures.forEach((bitmap) => bitmap.close());
}
