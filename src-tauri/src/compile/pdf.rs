//! PDF writer, and the pages of the book for the interface.
//!
//! Writes PDF 1.4 by hand: no external crate is needed. Text is laid out with
//! greedy line breaking, left/center/right alignment, first-line indents,
//! page breaks, keep-with-next for headings, and page numbers. Scene breaks
//! and quotes are drawn as vector paths.
//!
//! - `fonts`, `widths`: the fonts of the pages and how wide their letters are.
//! - `lines`: paragraphs cut into lines. `paragraphs`: the paragraphs of the
//!   book. `quote`: the ones in a box. `pager`: all of it on the pages.
//! - `file`: the pages as a PDF file. `objects`: what such a file is made of.
//! - `read`, `view`: the pages as the interface draws them. They are read
//!   from what the file would have, so both are always the same.

mod file;
mod fonts;
mod lines;
mod objects;
mod pager;
mod paragraphs;
mod quote;
mod read;
mod view;
mod widths;

pub use fonts::Embedded;
pub use objects::{add_fonts, FileFont, Objects};
pub use pager::pdf_string;
pub use view::{to_pages, BookPages};

use super::docx::round_words;
use super::letters::encode;
use super::Compiled;
use fonts::{Fonts, Kind, Sty};
use lines::{layout_lines, Align};
use pager::{text_op, Page, Pager};
use paragraphs::{Builder, Source, Start};

/// The book on its pages.
struct Layout {
    page_w: f32,
    page_h: f32,
    fonts: Fonts,
    pages: Vec<Page>,
    sources: Vec<Source>,
    starts: Vec<Start>,
}

pub fn to_pdf(c: &Compiled) -> Vec<u8> {
    file::write(c, &lay_out(c))
}

fn lay_out(c: &Compiled) -> Layout {
    let s = c.settings;
    let fonts = Fonts::new(&s.font_family, s.embed_fonts);
    let (page_w, page_h) = s.page_size_points();
    let mut pager = Pager {
        fonts: &fonts,
        page_w,
        page_h,
        top: s.margin * 72.0,
        bottom: s.margin * 72.0,
        left: s.margin_left * 72.0,
        right: s.margin * 72.0,
        facing: s.facing_pages,
        pages: Vec::new(),
        y: 0.0,
        para: 0,
        line: 0,
    };

    let mut b = Builder::new(s, page_h);
    if s.title_page {
        title_page(c, &mut pager, &b);
    }
    for f in c.flow() {
        b.flow(&f);
    }
    for (i, p) in b.paras.iter().enumerate() {
        (pager.para, pager.line) = (i, 0);
        // Keep a heading with the first two lines of what follows.
        let next_h = b.paras.get(i + 1).map_or(0.0, |n| n.space_before + n.leading * 2.0);
        match (p.ornament, p.quote) {
            (Some(design), _) => pager.ornament(p, design, next_h),
            (_, Some(style)) => pager.quote(p, style),
            _ => pager.paragraph(p, next_h),
        }
    }
    if pager.pages.is_empty() {
        pager.new_page();
    }
    running_heads(c, &mut pager, &b.starts);

    let Builder { sources, starts, .. } = b;
    let pages = pager.pages;
    Layout { page_w, page_h, fonts, pages, sources, starts }
}

fn title_page(c: &Compiled, pager: &mut Pager, b: &Builder) {
    let (s, size, plain) = (c.settings, c.settings.font_size, Sty::default());
    pager.new_page();
    if s.preset == "manuscript" {
        let top = pager.page_h - pager.top - size;
        if !c.author.is_empty() {
            let ops = text_op(pager.left, top, &encode(&c.author), plain, size);
            pager.draw(&ops);
        }
        let words = encode(&c.about_words(&round_words(c.word_count())));
        let x = pager.page_w - pager.right - pager.fonts.width(&words, plain, size);
        pager.draw(&text_op(x, top, &words, plain, size));
    }
    let typed = pager.fonts.kind == Kind::Typewriter;
    let ts = if typed { size } else { size * 2.0 };
    let sty = Sty { bold: !typed, ..Sty::default() };
    let title = b.para(&[(s.title_text(&c.title).as_str(), sty)], ts, Align::Center);
    let lines = layout_lines(&title, pager.fonts, pager.avail());
    let ty = pager.page_h * 0.55;
    for (i, line) in lines.iter().enumerate() {
        let y = ty + (lines.len() - 1 - i) as f32 * ts * 1.2;
        let text: Vec<u8> = line.pieces.iter().flat_map(|(bytes, _)| bytes.iter().copied()).collect();
        pager.centered(y, &text, sty, ts);
    }
    if !c.author.is_empty() {
        pager.centered(ty - ts * 2.0, &encode(&c.by_line()), plain, size);
    }
}

/// The header and the number of each page. The title page and the blank ones
/// have neither, and with facing pages the ones where a chapter begins have no
/// header, as in printed books.
fn running_heads(c: &Compiled, pager: &mut Pager, starts: &[Start]) {
    let s = c.settings;
    let (w, size, plain) = (pager.page_w, s.font_size, Sty::default());
    let (inner, outer) = (s.margin_left * 72.0, s.margin * 72.0);
    let (over, under) = (pager.page_h - pager.top / 2.0, pager.bottom / 2.0);
    let fonts = pager.fonts;
    let surname = c.author.split_whitespace().last().unwrap_or("");
    // The text after the title page begins with the page 1.
    let before = if !s.title_page {
        0
    } else if s.facing_pages {
        2
    } else {
        1
    };
    for (i, page) in pager.pages.iter_mut().enumerate().skip(before) {
        if page.ops.is_empty() {
            continue;
        }
        let begins = page.spots.iter().any(|spot| spot.from == 0 && starts.iter().any(|t| t.chapter && t.new_page && t.para == spot.para));
        if !s.header_text.is_empty() && !(s.facing_pages && begins) {
            let bytes = encode(&s.header_text);
            // At the outer side of each page.
            let x = match (s.facing_pages, i % 2) {
                (false, _) => inner,
                (true, 1) => outer,
                (true, _) => w - outer - fonts.width(&bytes, plain, size * 0.9),
            };
            page.ops.extend(text_op(x, over, &bytes, plain, size * 0.9));
        }
        let n = i - before + 1;
        if !s.page_numbers {
            continue;
        }
        page.number = Some(n);
        if s.preset == "manuscript" {
            let mut label = format!("{} / {n}", c.title.to_uppercase());
            if !surname.is_empty() {
                label = format!("{surname} / {label}");
            }
            let bytes = encode(&label);
            let x = w - outer - fonts.width(&bytes, plain, size);
            page.ops.extend(text_op(x, over, &bytes, plain, size));
        } else {
            let bytes = encode(&n.to_string());
            let x = (w - fonts.width(&bytes, plain, size * 0.9)) / 2.0;
            page.ops.extend(text_op(x, under, &bytes, plain, size * 0.9));
        }
    }
}
