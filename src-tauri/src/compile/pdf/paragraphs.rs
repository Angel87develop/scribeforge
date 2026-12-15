//! Turns the flow of the book into the paragraphs of its pages.

use uuid::Uuid;

use super::super::{is_centered_style, CompileSettings, Flow};
use super::fonts::{Kind, Sty};
use super::lines::{span_pieces, tokenize, Align, PPara};
use crate::project::document::Block;

/// What a paragraph is in the project: a block of a document, or its title.
#[derive(Debug, Clone, Copy)]
pub struct Source {
    pub doc: Uuid,
    pub block: Option<usize>,
}

/// Where a folder or a document begins.
pub struct Start {
    pub doc: Uuid,
    pub title: String,
    pub level: u8,
    pub chapter: bool,
    /// It asks for a page of its own.
    pub new_page: bool,
    /// The paragraph it begins with.
    pub para: usize,
}

pub struct Builder<'a> {
    pub s: &'a CompileSettings,
    pub paras: Vec<PPara>,
    /// One for each paragraph.
    pub sources: Vec<Source>,
    pub starts: Vec<Start>,
    pub pending_break: bool,
    /// The page of the break is one of the right.
    pub pending_right: bool,
    pub after_break: bool,
    pub page_content_h: f32,
    pub at: Source,
}

impl<'a> Builder<'a> {
    pub fn new(s: &'a CompileSettings, page_h: f32) -> Self {
        Builder {
            s,
            paras: Vec::new(),
            sources: Vec::new(),
            starts: Vec::new(),
            pending_break: s.title_page,
            // The back of the title page stays blank.
            pending_right: true,
            after_break: true,
            page_content_h: page_h - 2.0 * s.margin * 72.0,
            at: Source { doc: Uuid::nil(), block: None },
        }
    }

    pub fn leading(&self, size: f32) -> f32 {
        size * 1.15 * self.s.line_spacing
    }

    fn push(&mut self, mut p: PPara) {
        if self.pending_break {
            p.page_break = true;
            p.right_page = self.pending_right;
            self.pending_break = false;
        }
        self.paras.push(p);
        self.sources.push(self.at);
    }

    pub fn para(&self, pieces: &[(&str, Sty)], size: f32, align: Align) -> PPara {
        PPara {
            toks: tokenize(pieces),
            ornament: None,
            quote: None,
            size,
            leading: self.leading(size),
            align,
            first_indent: 0.0,
            left: 0.0,
            space_before: 0.0,
            space_after: self.s.paragraph_spacing,
            page_break: false,
            right_page: false,
            keep_with_next: false,
            syllables: align == Align::Justify && self.s.cuts_syllables(),
        }
    }

    fn heading_size(&self, level: u8) -> f32 {
        let scale = if Kind::of(&self.s.font_family) == Kind::Typewriter {
            1.0
        } else {
            match level {
                1 => 1.5,
                2 => 1.3,
                3 => 1.15,
                _ => 1.05,
            }
        };
        self.s.font_size * scale
    }

    pub fn flow(&mut self, f: &Flow) {
        let size = self.s.font_size;
        match f {
            Flow::Section { id, title, show_title, level, chapter, new_page } => {
                self.at = Source { doc: *id, block: None };
                if *new_page {
                    // The text after the title page is on the right anyway.
                    self.pending_right = self.s.chapters_on_right || (self.pending_break && self.pending_right);
                    self.pending_break = true;
                }
                let first = self.paras.is_empty();
                self.starts.push(Start {
                    doc: *id,
                    title: title.clone(),
                    level: *level,
                    chapter: *chapter,
                    new_page: *new_page || (*chapter && first),
                    para: self.paras.len(),
                });
                if *show_title {
                    self.title(title, *level, *chapter, *new_page);
                }
                self.after_break = true;
            }
            Flow::Separator => {
                let p = self.separator(self.s.separator.as_str(), size);
                self.push(p);
                self.after_break = true;
            }
            Flow::Block(b, i) => {
                self.at.block = Some(*i);
                self.block(b);
            }
        }
    }

    fn title(&mut self, title: &str, level: u8, chapter: bool, new_page: bool) {
        let size = if chapter && self.s.chapter_title_size > 0.0 {
            self.s.chapter_title_size
        } else {
            self.heading_size(level)
        };
        let sty = Sty { bold: Kind::of(&self.s.font_family) != Kind::Typewriter, ..Sty::default() };
        let mut p = self.para(&[(title, sty)], size, if chapter { Align::Center } else { Align::Left });
        p.keep_with_next = true;
        let line = self.leading(self.s.font_size);
        p.space_before = if chapter && (new_page || self.pending_break) { self.page_content_h / 4.0 } else { line };
        p.space_after = line * if chapter { 1.0 } else { 0.25 };
        self.push(p);
    }

    /// A break between two scenes written as text; a blank one is one line.
    fn separator(&self, text: &str, size: f32) -> PPara {
        let mut p = self.para(&[(text, Sty::default())], size, Align::Center);
        if !text.trim().is_empty() {
            p.space_before = self.s.separator_space();
            p.space_after = p.space_after.max(p.space_before);
        }
        p
    }

    fn block(&mut self, b: &Block) {
        let size = self.s.font_size;
        let keep = self.s.keep_formatting;
        let mut opens = true;
        match b {
            Block::Paragraph { attrs, spans } => {
                let centered = is_centered_style(attrs.style.as_deref());
                let align = match attrs.align.as_deref() {
                    Some("center") => Align::Center,
                    Some("right") => Align::Right,
                    Some("justify") => Align::Justify,
                    _ if centered => Align::Center,
                    _ if self.s.justified() => Align::Justify,
                    _ => Align::Left,
                };
                let mut p = self.para(&span_pieces(spans, keep, Sty::default()), size, align);
                if matches!(align, Align::Left | Align::Justify) && !self.after_break {
                    p.first_indent = self.s.first_line_indent * 72.0;
                }
                p.space_before = self.s.paragraph_spacing_before;
                self.push(p);
                opens = false;
            }
            Block::Heading { level, spans, .. } => {
                let hs = self.heading_size(level.saturating_add(1));
                let base = Sty { bold: true, ..Sty::default() };
                let mut p = self.para(&span_pieces(spans, keep, base), hs, Align::Left);
                p.keep_with_next = true;
                p.space_before = self.leading(size) * 0.5;
                self.push(p);
            }
            Block::BlockQuote { design, attrs, spans } => {
                let p = match self.s.quote(design) {
                    Some(style) => self.quote(style, attrs, spans),
                    None => {
                        let base = Sty { italic: true, ..Sty::default() };
                        let mut p = self.para(&span_pieces(spans, keep, base), size, Align::Left);
                        p.left = 36.0;
                        p
                    }
                };
                self.push(p);
            }
            Block::ListUnordered { items } | Block::ListOrdered { items } => {
                let ordered = matches!(b, Block::ListOrdered { .. });
                for (i, it) in items.iter().enumerate() {
                    let marker = if ordered { format!("{}. ", i + 1) } else { "\u{2022} ".to_string() };
                    let mut pieces = vec![(marker.as_str(), Sty::default())];
                    pieces.extend(span_pieces(&it.spans, keep, Sty::default()));
                    let mut p = self.para(&pieces, size, Align::Left);
                    p.left = 18.0;
                    self.push(p);
                }
            }
            Block::CodeBlock { text } => {
                let cs = size * 0.9;
                let mut p = self.para(&[(text.as_str(), Sty { mono: true, ..Sty::default() })], cs, Align::Left);
                p.leading = cs * 1.2;
                p.left = 18.0;
                self.push(p);
            }
            // Pictures are only shown in the editor.
            Block::Image(_) => opens = self.after_break,
            Block::Divider { design } => {
                let p = match self.s.scene_break(design) {
                    Some(design) => {
                        let mut p = self.para(&[], size, Align::Center);
                        p.ornament = Some(design);
                        p.space_before = self.leading(size) * 0.5;
                        p.space_after = p.space_before + self.s.paragraph_spacing;
                        p
                    }
                    None => self.separator(self.s.scene_break_text(), size),
                };
                self.push(p);
            }
        }
        self.after_break = opens;
    }
}
