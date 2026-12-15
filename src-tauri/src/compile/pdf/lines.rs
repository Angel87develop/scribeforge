//! Paragraphs and how they are cut into lines.

use super::fonts::{Fonts, Sty};
use super::super::hyphens::cuts;
use super::super::letters::{decode, encode_char};
use super::super::span_style;
use crate::artwork::Drawing;
use crate::project::document::Span;
use crate::quotes::Style;

#[derive(Debug, Clone, Copy, PartialEq)]
pub enum Align {
    Left,
    Center,
    Right,
    /// Left with every line but the last stretched to the full width.
    Justify,
}

/// Letters of the same style in a row.
type Piece = (Vec<u8>, Sty);

pub enum Tok {
    Word(Vec<Piece>),
    Space(Sty),
    Break,
}

pub struct PPara {
    pub toks: Vec<Tok>,
    /// Draw this scene break instead of the text.
    pub ornament: Option<&'static Drawing>,
    /// Set the text in the box of this quote style.
    pub quote: Option<&'static Style>,
    pub size: f32,
    pub leading: f32,
    pub align: Align,
    pub first_indent: f32,
    pub left: f32,
    pub space_before: f32,
    pub space_after: f32,
    pub page_break: bool,
    /// The page it starts is one of the right, in a book with facing pages.
    pub right_page: bool,
    pub keep_with_next: bool,
    /// Cut long words by their syllables.
    pub syllables: bool,
}

pub fn tokenize(pieces: &[(&str, Sty)]) -> Vec<Tok> {
    let mut toks = Vec::new();
    let mut cur: Vec<(Vec<u8>, Sty)> = Vec::new();
    for (text, sty) in pieces {
        for ch in text.chars() {
            match ch {
                ' ' | '\t' | '\u{a0}' => {
                    if !cur.is_empty() {
                        toks.push(Tok::Word(std::mem::take(&mut cur)));
                    }
                    toks.push(Tok::Space(*sty));
                }
                '\n' => {
                    if !cur.is_empty() {
                        toks.push(Tok::Word(std::mem::take(&mut cur)));
                    }
                    toks.push(Tok::Break);
                }
                '\r' => {}
                c => {
                    let b = encode_char(c);
                    match cur.last_mut() {
                        Some((bytes, s)) if s == sty => bytes.push(b),
                        _ => cur.push((vec![b], *sty)),
                    }
                }
            }
        }
    }
    if !cur.is_empty() {
        toks.push(Tok::Word(cur));
    }
    toks
}

pub fn span_pieces<'s>(spans: &'s [Span], keep: bool, base: Sty) -> Vec<(&'s str, Sty)> {
    spans
        .iter()
        .map(|s| {
            let st = span_style(s, keep);
            (
                s.text.as_str(),
                Sty {
                    bold: base.bold || st.bold,
                    italic: base.italic || st.italic,
                    underline: st.underline,
                    strike: st.strike,
                    mono: base.mono || st.code,
                    sans: base.sans,
                },
            )
        })
        .collect()
}

#[derive(Default)]
pub struct Line {
    pub pieces: Vec<Piece>,
    pub width: f32,
    /// Ends the paragraph or a forced line break: never stretched.
    pub last: bool,
}

impl Line {
    fn push(&mut self, bytes: &[u8], sty: Sty) {
        match self.pieces.last_mut() {
            Some((b, s)) if *s == sty => b.extend_from_slice(bytes),
            _ => self.pieces.push((bytes.to_vec(), sty)),
        }
    }
}

/// Lines in a row that can end in a hyphen.
const HYPHENS: usize = 2;
/// How much wider the spaces of a line can be before a word is cut to fill it,
/// in parts of a space.
const LOOSE: f32 = 0.6;

/// The start of a word that fits in `room`, with its hyphen, and the rest.
fn cut_word(word: &[Piece], p: &PPara, fonts: &Fonts, room: f32) -> Option<(Vec<Piece>, Vec<Piece>)> {
    let letters: Vec<(u8, Sty)> = word.iter().flat_map(|(bytes, sty)| bytes.iter().map(|b| (*b, *sty))).collect();
    let chars: Vec<char> = letters.iter().map(|(b, _)| decode(*b)).collect();
    let group = |part: &[(u8, Sty)], hyphen: bool| {
        let mut line = Line::default();
        part.iter().for_each(|(b, sty)| line.push(&[*b], *sty));
        if let (true, Some((_, sty))) = (hyphen, part.last()) {
            line.push(b"-", *sty);
        }
        line.pieces
    };
    cuts(&chars, p.syllables)
        .into_iter()
        .rev()
        .map(|cut| (group(&letters[..cut.at], cut.hyphen), cut.at))
        .find(|(start, _)| width_of(start, p, fonts) <= room)
        .map(|(start, at)| (start, group(&letters[at..], false)))
}

fn width_of(pieces: &[Piece], p: &PPara, fonts: &Fonts) -> f32 {
    pieces.iter().map(|(b, s)| fonts.width(b, *s, p.size)).sum()
}

pub fn layout_lines(p: &PPara, fonts: &Fonts, avail: f32) -> Vec<Line> {
    let mut lines: Vec<Line> = Vec::new();
    let mut line = Line::default();
    let mut pending_space: Option<Sty> = None;
    let mut hyphens = 0;
    let width_for = |lines: &Vec<Line>| {
        if lines.is_empty() {
            (avail - p.first_indent).max(avail * 0.3)
        } else {
            avail
        }
    };

    for tok in &p.toks {
        match tok {
            Tok::Space(sty) => {
                if !line.pieces.is_empty() {
                    pending_space = Some(*sty);
                }
            }
            Tok::Break => {
                line.last = true;
                lines.push(std::mem::take(&mut line));
                pending_space = None;
                hyphens = 0;
            }
            Tok::Word(pieces) => {
                let mut pieces = pieces;
                let rest;
                let mut w = width_of(pieces, p, fonts);
                let space_w = pending_space.map_or(0.0, |s| fonts.width(b" ", s, p.size));
                if !line.pieces.is_empty() && line.width + space_w + w > width_for(&lines) {
                    let empty = width_for(&lines) - line.width;
                    let spaces = line.pieces.iter().flat_map(|(b, _)| b).filter(|b| **b == b' ').count();
                    let loose = empty > LOOSE * space_w * spaces as f32;
                    let cut = Some(()).filter(|_| loose && hyphens < HYPHENS).and_then(|_| cut_word(pieces, p, fonts, empty - space_w));
                    hyphens = if cut.is_some() { hyphens + 1 } else { 0 };
                    if let Some((start, end)) = cut {
                        if let Some(s) = pending_space {
                            line.push(b" ", s);
                        }
                        line.width += space_w + width_of(&start, p, fonts);
                        start.iter().for_each(|(bytes, sty)| line.push(bytes, *sty));
                        rest = end;
                        pieces = &rest;
                        w = width_of(pieces, p, fonts);
                    }
                    lines.push(std::mem::take(&mut line));
                    pending_space = None;
                } else if let Some(s) = pending_space.take() {
                    line.push(b" ", s);
                    line.width += space_w;
                }
                if line.pieces.is_empty() && w > width_for(&lines) {
                    // A word longer than the line: break it between characters.
                    for (bytes, sty) in pieces {
                        for &b in bytes {
                            let cw = fonts.byte_width(b, *sty) * p.size / 1000.0;
                            if !line.pieces.is_empty() && line.width + cw > width_for(&lines) {
                                lines.push(std::mem::take(&mut line));
                            }
                            line.push(&[b], *sty);
                            line.width += cw;
                        }
                    }
                } else {
                    for (bytes, sty) in pieces {
                        line.push(bytes, *sty);
                    }
                    line.width += w;
                }
            }
        }
    }
    if !line.pieces.is_empty() || lines.is_empty() {
        line.last = true;
        lines.push(line);
    }
    lines
}
