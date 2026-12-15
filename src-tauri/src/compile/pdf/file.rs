//! The pages of the book as a PDF file.

use super::super::Compiled;
use super::fonts::COUNT;
use super::objects::{add_fonts, count_fonts, FileFont, Objects};
use super::{read, Layout};

/// 1 is the catalog and 2 the list of pages. The fonts of the pages go from
/// here, in their order.
const FONTS: usize = 3;

pub fn write(c: &Compiled, book: &Layout) -> Vec<u8> {
    let used = read::letters_used(&book.pages);
    // Only those with some letter: a printer refuses a file that names a font
    // and does not carry it, even when no page uses it.
    let fonts: Vec<(usize, FileFont)> = (0..COUNT)
        .filter(|i| used[*i].contains(&true))
        .map(|i| (i, book.fonts.embedded(i).map_or_else(|| FileFont::Known(book.fonts.standard(i)), |font| FileFont::Carried(font, &used[i]))))
        .collect();
    let about = FONTS + count_fonts(&fonts);
    // Two objects for each page.
    let kids: Vec<String> = (0..book.pages.len()).map(|i| format!("{} 0 R", about + 1 + i * 2)).collect();

    let mut out = Objects::new();
    out.add(b"<< /Type /Catalog /Pages 2 0 R >>");
    out.add(format!("<< /Type /Pages /Kids [{}] /Count {} >>", kids.join(" "), kids.len()).as_bytes());
    add_fonts(&mut out, &fonts);
    out.add_about(&c.title, &c.author);

    let names: Vec<String> = fonts.iter().enumerate().map(|(n, (i, _))| format!("/F{} {} 0 R", i + 1, FONTS + n)).collect();
    for page in &book.pages {
        let body = format!(
            "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 {:.2} {:.2}] \
             /Resources << /Font << {} >> >> /Contents {} 0 R >>",
            book.page_w,
            book.page_h,
            names.join(" "),
            out.next() + 1
        );
        out.add(body.as_bytes());
        out.add_stream("", &page.ops);
    }
    out.finish(about)
}
