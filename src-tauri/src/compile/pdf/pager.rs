//! Puts the lines on the pages: page breaks, the margins of each side, scene
//! breaks, and what paragraph is in each place.

use super::fonts::{Fonts, Sty};
use super::lines::{layout_lines, Align, Line, PPara};
use crate::artwork::{self, Drawing};

/// A part of a paragraph on a page, from its top to its bottom. The axis of a
/// PDF page goes up.
#[derive(Debug, Clone, Copy)]
pub struct Spot {
    pub para: usize,
    pub top: f32,
    pub bottom: f32,
    /// Its lines: the first one, and the one after the last.
    pub from: usize,
    pub to: usize,
}

#[derive(Default)]
pub struct Page {
    /// What is drawn, in the operators of a PDF.
    pub ops: Vec<u8>,
    pub spots: Vec<Spot>,
    /// The number written on it.
    pub number: Option<usize>,
}

pub struct Pager<'f> {
    pub fonts: &'f Fonts,
    pub page_w: f32,
    pub page_h: f32,
    pub top: f32,
    pub bottom: f32,
    /// The margins at the sides of the page being written.
    pub left: f32,
    pub right: f32,
    /// The inner margin is at the left of the odd pages and at the right of
    /// the even ones.
    pub facing: bool,
    pub pages: Vec<Page>,
    pub y: f32,
    /// The paragraph being written, and the next of its lines.
    pub para: usize,
    pub line: usize,
}

pub fn pdf_string(bytes: &[u8], out: &mut Vec<u8>) {
    out.push(b'(');
    for &b in bytes {
        if matches!(b, b'(' | b')' | b'\\') {
            out.push(b'\\');
        }
        out.push(b);
    }
    out.push(b')');
}

pub fn text_op(x: f32, y: f32, text: &[u8], sty: Sty, size: f32) -> Vec<u8> {
    let mut ops = format!("BT /F{} {size:.2} Tf {x:.2} {y:.2} Td ", sty.font_index()).into_bytes();
    pdf_string(text, &mut ops);
    ops.extend_from_slice(b" Tj ET\n");
    ops
}

impl Pager<'_> {
    pub fn avail(&self) -> f32 {
        self.page_w - self.left - self.right
    }

    pub fn new_page(&mut self) {
        if self.facing && !self.pages.is_empty() {
            std::mem::swap(&mut self.left, &mut self.right);
        }
        self.pages.push(Page::default());
        self.y = self.page_h - self.top;
    }

    /// Start the page that a paragraph asks for, or the first one.
    pub fn open_page(&mut self, p: &PPara) {
        let written = self.pages.last().is_some_and(|page| !page.ops.is_empty());
        if self.pages.is_empty() || (p.page_break && written) {
            self.new_page();
        }
        if self.facing && p.right_page && self.pages.len() % 2 == 0 {
            self.new_page();
        }
    }

    pub fn at_page_top(&self) -> bool {
        (self.y - (self.page_h - self.top)).abs() < 0.01
    }

    pub fn cur(&mut self) -> &mut Page {
        if self.pages.is_empty() {
            self.new_page();
        }
        self.pages.last_mut().unwrap()
    }

    pub fn draw(&mut self, ops: &[u8]) {
        self.cur().ops.extend_from_slice(ops);
    }

    /// Text in the middle of the page.
    pub fn centered(&mut self, y: f32, text: &[u8], sty: Sty, size: f32) {
        let x = (self.page_w - self.fonts.width(text, sty, size)) / 2.0;
        self.draw(&text_op(x, y, text, sty, size));
    }

    /// The line of the paragraph that goes from `y` down is written.
    fn mark(&mut self, height: f32) {
        let (para, line, top) = (self.para, self.line, self.y);
        self.line += 1;
        let spots = &mut self.cur().spots;
        match spots.last_mut() {
            Some(s) if s.para == para => (s.bottom, s.to) = (top - height, line + 1),
            _ => spots.push(Spot { para, top, bottom: top - height, from: line, to: line + 1 }),
        }
    }

    pub fn draw_line(&mut self, p: &PPara, line: &Line, first: bool) {
        self.mark(p.leading);
        let avail = self.avail();
        let indent = if first { p.first_indent } else { 0.0 };
        let x0 = self.left + p.left
            + match p.align {
                Align::Left | Align::Justify => indent,
                Align::Center => ((avail - p.left - line.width) / 2.0).max(0.0),
                Align::Right => (avail - p.left - line.width).max(0.0),
            };
        // Justified lines spread the leftover width over their spaces with
        // the word-spacing operator (it only affects byte 32).
        let spaces = line.pieces.iter().flat_map(|(b, _)| b.iter()).filter(|&&b| b == b' ').count();
        let word_spacing = if p.align == Align::Justify && !line.last && spaces > 0 {
            ((avail - p.left - indent - line.width) / spaces as f32).max(0.0)
        } else {
            0.0
        };
        let baseline = self.y - p.size;
        let mut ops: Vec<u8> = format!("BT {x0:.2} {baseline:.2} Td ").into_bytes();
        if word_spacing > 0.0 {
            ops.extend_from_slice(format!("{word_spacing:.3} Tw ").as_bytes());
        }
        let mut decorations = String::new();
        let mut x = x0;
        for (bytes, sty) in &line.pieces {
            ops.extend_from_slice(format!("/F{} {:.2} Tf ", sty.font_index(), p.size).as_bytes());
            pdf_string(bytes, &mut ops);
            ops.extend_from_slice(b" Tj ");
            let w = self.fonts.width(bytes, *sty, p.size)
                + word_spacing * bytes.iter().filter(|&&b| b == b' ').count() as f32;
            if sty.underline {
                decorations.push_str(&format!("{x:.2} {:.2} {w:.2} 0.6 re f\n", baseline - p.size * 0.12));
            }
            if sty.strike {
                decorations.push_str(&format!("{x:.2} {:.2} {w:.2} 0.6 re f\n", baseline + p.size * 0.28));
            }
            x += w;
        }
        // Word spacing is graphics state: reset it so later text is unaffected.
        if word_spacing > 0.0 {
            ops.extend_from_slice(b"0 Tw ");
        }
        ops.extend_from_slice(b"ET\n");
        ops.extend_from_slice(decorations.as_bytes());
        self.draw(&ops);
        self.y -= p.leading;
    }

    pub fn paragraph(&mut self, p: &PPara, next_height: f32) {
        self.open_page(p);
        let lines = layout_lines(p, self.fonts, self.avail() - p.left);
        let before = if self.at_page_top() && !p.page_break { 0.0 } else { p.space_before };
        let mut needed = before + p.leading * lines.len().min(2) as f32;
        if p.keep_with_next {
            needed = before + p.leading * lines.len() as f32 + next_height;
        }
        if self.y - needed < self.bottom && !self.at_page_top() {
            self.new_page();
        } else {
            self.y -= before;
        }
        let fits = |pager: &Self, n: f32| pager.y - p.leading * n >= pager.bottom - 0.01;
        for (i, line) in lines.iter().enumerate() {
            // The last line does not go to the next page alone.
            let lonely = i >= 2 && i + 2 == lines.len() && fits(self, 1.0) && !fits(self, 2.0);
            if (!fits(self, 1.0) || lonely) && !self.at_page_top() {
                self.new_page();
            }
            self.draw_line(p, line, i == 0);
        }
        self.y -= p.space_after;
    }

    /// Draw a scene break, with at least `next_height` left below it so that
    /// it stays with the scene it opens.
    pub fn ornament(&mut self, p: &PPara, design: &Drawing, next_height: f32) {
        self.open_page(p);
        let (w, h) = design.size(p.size, self.avail());
        let below = h + p.space_after + next_height;
        if self.y - p.space_before - below < self.bottom && !self.at_page_top() {
            self.new_page();
        } else if !self.at_page_top() {
            self.y -= p.space_before;
        }
        self.mark(h);
        let x = self.left + (self.avail() - w) / 2.0;
        let ops = artwork::pdf(design, x, self.y, w);
        self.draw(ops.as_bytes());
        self.y -= h + p.space_after;
    }
}
