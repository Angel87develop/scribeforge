//! The pages of the book as the interface draws them, and what part of the
//! project is in each place.

use serde::Serialize;
use uuid::Uuid;

use super::super::letters::decode_all;
use super::super::Compiled;
use super::fonts::FontLook;
use super::read::{read, tidy};
use super::paragraphs::Source;
use super::{lay_out, Layout};

/// Everything is in points, from the top left of the page.
#[derive(Debug, Serialize)]
pub struct BookPages {
    pub width: f32,
    pub height: f32,
    /// The odd pages are on the right and the even ones on the left.
    pub facing: bool,
    pub fonts: Vec<FontLook>,
    pub pages: Vec<PageView>,
    pub starts: Vec<StartView>,
    pub words: u32,
}

#[derive(Debug, Serialize)]
pub struct PageView {
    /// The number written on it.
    pub number: Option<usize>,
    pub lines: Vec<LineView>,
    #[serde(skip_serializing_if = "Vec::is_empty")]
    pub shapes: Vec<ShapeView>,
    pub parts: Vec<Part>,
}

#[derive(Debug, Serialize)]
pub struct LineView {
    pub x: f32,
    pub y: f32,
    pub size: f32,
    #[serde(skip_serializing_if = "is_zero")]
    pub spread: f32,
    /// The place of the font among the ones of the book, and the text.
    pub runs: Vec<(usize, String)>,
}

#[derive(Debug, Serialize)]
pub struct ShapeView {
    pub path: String,
    pub grey: f32,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub line: Option<f32>,
    pub round: bool,
    pub even_odd: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub clip: Option<String>,
}

/// A paragraph of the project on a page, or the part of it that fits there.
#[derive(Debug, Serialize)]
pub struct Part {
    pub doc: Uuid,
    /// The block of the document; its title when there is none.
    pub block: Option<usize>,
    pub top: f32,
    pub height: f32,
    /// How much of the paragraph is before and at the end of this part, from
    /// 0 to 1.
    pub from: f32,
    pub to: f32,
}

/// A folder or a document, and the page where it begins.
#[derive(Debug, Serialize)]
pub struct StartView {
    pub doc: Uuid,
    pub title: String,
    pub level: u8,
    pub chapter: bool,
    /// Counted from 0, the title page included.
    pub page: usize,
}

fn is_zero(v: &f32) -> bool {
    *v == 0.0
}

pub fn to_pages(c: &Compiled) -> BookPages {
    let book = lay_out(c);
    // The page where each paragraph begins, and how many lines it has.
    let mut begins = vec![None; book.sources.len()];
    let mut lines = vec![1usize; book.sources.len()];
    for (i, page) in book.pages.iter().enumerate() {
        for spot in &page.spots {
            begins[spot.para].get_or_insert(i);
            lines[spot.para] = spot.to;
        }
    }
    let spans = spans(&book.sources, &lines);
    let last = book.pages.len() - 1;
    let starts = book.starts.iter().map(|s| StartView {
        doc: s.doc,
        title: s.title.clone(),
        level: s.level,
        chapter: s.chapter,
        page: begins.get(s.para).copied().flatten().unwrap_or(last),
    });
    BookPages {
        width: book.page_w,
        height: book.page_h,
        facing: c.settings.facing_pages,
        fonts: book.fonts.looks(),
        starts: starts.collect(),
        pages: (0..book.pages.len()).map(|i| page(&book, i, &spans)).collect(),
        words: c.word_count(),
    }
}

/// For each paragraph, the lines that its block has before it and in all: the
/// items of a list are paragraphs of one block.
fn spans(sources: &[Source], lines: &[usize]) -> Vec<(usize, usize)> {
    let mut out = Vec::with_capacity(lines.len());
    while out.len() < lines.len() {
        let first = out.len();
        let same = |s: &&Source| s.block.is_some() && (s.doc, s.block) == (sources[first].doc, sources[first].block);
        let last = first + sources[first..].iter().take_while(same).count().max(1);
        let total = lines[first..last].iter().sum();
        let mut before = 0;
        for n in &lines[first..last] {
            out.push((before, total));
            before += n;
        }
    }
    out
}

fn page(book: &Layout, i: usize, spans: &[(usize, usize)]) -> PageView {
    let (page, h) = (&book.pages[i], book.page_h);
    let (lines, shapes) = read(&page.ops, h);
    PageView {
        number: page.number,
        lines: lines
            .into_iter()
            .map(|l| LineView {
                x: l.x,
                y: tidy(h - l.y),
                size: l.size,
                spread: l.spread,
                runs: l.runs.into_iter().map(|r| (r.font - 1, decode_all(&r.bytes))).collect(),
            })
            .collect(),
        shapes: shapes
            .into_iter()
            .map(|s| ShapeView { path: s.path, grey: s.grey, line: s.line, round: s.round, even_odd: s.even_odd, clip: s.clip })
            .collect(),
        parts: page
            .spots
            .iter()
            .map(|spot| {
                let (source, (before, total)) = (book.sources[spot.para], spans[spot.para]);
                let part = |line: usize| tidy((before + line) as f32 / total as f32);
                Part {
                    doc: source.doc,
                    block: source.block,
                    top: tidy(h - spot.top),
                    height: tidy(spot.top - spot.bottom),
                    from: part(spot.from),
                    to: part(spot.to),
                }
            })
            .collect(),
    }
}
