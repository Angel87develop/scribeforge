//! The letters of the pages: the fonts they use and how wide each letter is.
//!
//! The font of the book goes in the file when it is installed here and its
//! licence lets it. Otherwise it is written with Courier, Times or Helvetica,
//! which every PDF reader has.

use std::sync::Arc;

use serde::Serialize;

use super::widths::{proportional, HELVETICA, TIMES};
use crate::fonts::{self, Face};

/// How many fonts a page can use: four of the text, one of code and two of
/// the quotes set in a sans serif.
pub const COUNT: usize = 7;

/// The kind of letters a font has.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Kind {
    Typewriter,
    Serif,
    Sans,
}

impl Kind {
    pub fn of(family: &str) -> Self {
        let n = family.to_lowercase();
        if n.contains("courier") || n.contains("mono") || n.contains("typewriter") {
            Kind::Typewriter
        } else if n.contains("arial") || n.contains("helvetica") || n.contains("sans") || n.contains("segoe") {
            Kind::Sans
        } else {
            Kind::Serif
        }
    }

    /// The one of every PDF reader: regular, bold, italic and bold italic.
    fn standard(self) -> [&'static str; 4] {
        match self {
            Kind::Typewriter => ["Courier", "Courier-Bold", "Courier-Oblique", "Courier-BoldOblique"],
            Kind::Serif => ["Times-Roman", "Times-Bold", "Times-Italic", "Times-BoldItalic"],
            Kind::Sans => ["Helvetica", "Helvetica-Bold", "Helvetica-Oblique", "Helvetica-BoldOblique"],
        }
    }

    /// A name with the same widths that is installed on most computers.
    fn family(self) -> &'static str {
        match self {
            Kind::Typewriter => "Courier New",
            Kind::Serif => "Times New Roman",
            Kind::Sans => "Arial",
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Default)]
pub struct Sty {
    pub bold: bool,
    pub italic: bool,
    pub underline: bool,
    pub strike: bool,
    pub mono: bool,
    /// Bold sans serif, whatever the body family.
    pub sans: bool,
}

impl Sty {
    /// Font resource name: /F1../F4 body family, /F5 Courier for code, /F6 and
    /// /F7 Helvetica in bold and bold italic.
    pub fn font_index(self) -> usize {
        if self.mono {
            return 5;
        }
        if self.sans {
            return 6 + self.italic as usize;
        }
        1 + (self.bold as usize) + 2 * (self.italic as usize)
    }
}

/// A font that goes in the file.
pub struct Embedded {
    pub face: Arc<Face>,
    pub family: String,
    /// 0 regular, 1 bold, 2 italic, 3 bold italic.
    pub style: usize,
}

/// How the interface draws the letters of a font.
#[derive(Debug, Clone, Serialize)]
pub struct FontLook {
    pub family: String,
    pub bold: bool,
    pub italic: bool,
}

pub struct Fonts {
    pub kind: Kind,
    /// By resource name, from /F1.
    embedded: [Option<Embedded>; COUNT],
}

/// The kind and the style that each font of a page has.
fn slot(body: Kind, i: usize) -> (Kind, usize) {
    match i {
        0..=3 => (body, i),
        4 => (Kind::Typewriter, 0),
        5 => (Kind::Sans, 1),
        _ => (Kind::Sans, 3),
    }
}

impl Fonts {
    pub fn new(family: &str, embed: bool) -> Self {
        let kind = Kind::of(family);
        let embedded = std::array::from_fn(|i| {
            let (slot, style) = slot(kind, i);
            let wanted = if i < 4 { family } else { slot.family() };
            let name = fonts::find(wanted).or_else(|| fonts::find(slot.family())).filter(|_| embed)?;
            let (face, style) = fonts::load(name, style)?;
            Some(Embedded { face, family: name.to_string(), style })
        });
        Fonts { kind, embedded }
    }

    /// The font /F`i + 1`, when it goes in the file.
    pub fn embedded(&self, i: usize) -> Option<&Embedded> {
        self.embedded[i].as_ref()
    }

    /// Its name among the ones of every PDF reader.
    pub fn standard(&self, i: usize) -> &'static str {
        let (kind, style) = slot(self.kind, i);
        kind.standard()[style]
    }

    pub fn looks(&self) -> Vec<FontLook> {
        (0..COUNT)
            .map(|i| {
                let (kind, style) = slot(self.kind, i);
                let (family, style) = self.embedded(i).map_or_else(|| (kind.family().to_string(), style), |e| (e.family.clone(), e.style));
                FontLook { family, bold: style & 1 != 0, italic: style & 2 != 0 }
            })
            .collect()
    }

    /// In thousandths of the size of the text.
    pub fn byte_width(&self, b: u8, sty: Sty) -> f32 {
        if let Some(e) = self.embedded(sty.font_index() - 1) {
            return e.face.widths[b as usize];
        }
        if sty.mono || (self.kind == Kind::Typewriter && !sty.sans) {
            return 600.0;
        }
        let (table, bold) = match self.kind {
            Kind::Serif if !sty.sans => (&TIMES, 1.06),
            _ => (&HELVETICA, 1.07),
        };
        proportional(table, b) * if sty.bold || sty.sans { bold } else { 1.0 }
    }

    pub fn width(&self, text: &[u8], sty: Sty, size: f32) -> f32 {
        text.iter().map(|&b| self.byte_width(b, sty)).sum::<f32>() * size / 1000.0
    }
}
