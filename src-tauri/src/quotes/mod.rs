//! Quotes: passages set apart from the text, each in one of eight styles.
//!
//! A document only stores the id of the style (`Block::BlockQuote`). The
//! stylesheet in `src/features/Quotes/quotes.css` draws them in the interface,
//! in HTML and in EPUB; `STYLES` describes the same shapes for the formats
//! that have no stylesheets, PDF and DOCX.

use std::sync::OnceLock;

use crate::artwork::Drawing;
use crate::project::document::Span;

const CSS: &str = include_str!("../../../src/features/Quotes/quotes.css");

/// Measures are in ems of the text of the quote; greys go from 0 (black) to 1.
#[derive(Debug)]
pub struct Style {
    pub id: &'static str,
    pub mark: Mark,
    /// Space between the edges of the box and the text: top, right, bottom,
    /// left.
    pub padding: [f32; 4],
    /// Radius of the corners: top left, top right, bottom right, bottom left.
    pub corners: [f32; 4],
    /// Grey of the background.
    pub fill: Option<f32>,
    pub frame: Frame,
    /// Width of the black band on the left edge.
    pub band: f32,
    pub rule: Rule,
    pub bold: bool,
    pub italic: bool,
    /// Set in a sans serif, whatever the font of the text.
    pub sans: bool,
    /// Size of the text, relative to the text around the quote.
    pub scale: f32,
}

#[derive(Debug)]
pub struct Mark {
    /// Id of the drawing.
    drawing: &'static str,
    pub place: Place,
    /// Size, relative to the text of the quote.
    pub scale: f32,
    pub faint: bool,
}

#[derive(Debug, Clone, Copy, PartialEq)]
pub enum Place {
    /// In the top left corner.
    Corner,
    /// Above the text, centred.
    Above,
    /// On the left, half way down.
    Side,
    /// In the bottom right corner.
    End,
}

#[derive(Debug, Clone, Copy, PartialEq)]
pub enum Frame {
    Thin,
    Double,
}

/// A thin line inside the box.
#[derive(Debug, Clone, Copy, PartialEq)]
pub enum Rule {
    None,
    /// Under the text.
    Below,
    /// Two, short and centred, under the text.
    DoubleBelow,
    /// Between the mark and the text.
    Beside,
}

impl Mark {
    const fn new(drawing: &'static str, place: Place) -> Self {
        Self { drawing, place, scale: 1.0, faint: false }
    }

    pub fn drawing(&self) -> &'static Drawing {
        let all = marks();
        all.iter().find(|d| d.id == self.drawing).unwrap_or(&all[0])
    }
}

impl Style {
    const fn new(id: &'static str, mark: Mark) -> Self {
        Self {
            id,
            mark,
            padding: [1.3, 3.0, 1.3, 3.0],
            corners: [0.6; 4],
            fill: None,
            frame: Frame::Thin,
            band: 0.0,
            rule: Rule::None,
            bold: false,
            italic: false,
            sans: false,
            scale: 1.0,
        }
    }
}

/// In the order of the menu. The first is what a quote without a style is.
pub static STYLES: [Style; 8] = [
    Style {
        padding: [1.7, 3.0, 1.7, 3.0],
        fill: Some(0.94),
        band: 0.3,
        rule: Rule::Below,
        italic: true,
        ..Style::new("classic", Mark::new("open", Place::Corner))
    },
    Style { corners: [0.0; 4], ..Style::new("editorial", Mark::new("open", Place::Side)) },
    Style {
        padding: [2.5, 2.5, 2.0, 2.5],
        rule: Rule::DoubleBelow,
        bold: true,
        scale: 1.2,
        ..Style::new("pull", Mark { scale: 1.4, faint: true, ..Mark::new("open", Place::Above) })
    },
    Style {
        padding: [2.6, 3.0, 1.3, 3.0],
        corners: [3.0, 0.6, 3.0, 0.6],
        fill: Some(0.94),
        italic: true,
        ..Style::new("ornamental", Mark::new("leaf", Place::Above))
    },
    Style {
        padding: [1.5, 3.0, 1.5, 3.0],
        fill: Some(0.94),
        frame: Frame::Double,
        ..Style::new("framed", Mark::new("open", Place::Corner))
    },
    Style {
        padding: [1.5, 2.0, 1.5, 4.4],
        corners: [3.0, 0.6, 0.6, 3.0],
        fill: Some(0.9),
        bold: true,
        ..Style::new("spotlight", Mark::new("disc", Place::Side))
    },
    Style {
        padding: [1.3, 3.0, 1.3, 4.0],
        rule: Rule::Beside,
        ..Style::new("minimal", Mark::new("open", Place::Side))
    },
    Style {
        corners: [0.0, 1.6, 0.6, 0.0],
        fill: Some(0.9),
        band: 0.7,
        bold: true,
        sans: true,
        ..Style::new("modern", Mark { scale: 1.2, faint: true, ..Mark::new("close", Place::End) })
    },
];

/// The style with this id. An unknown id (a file from a newer version) or an
/// empty one is the first.
pub fn find(id: &str) -> &'static Style {
    STYLES.iter().find(|s| s.id == id).unwrap_or(&STYLES[0])
}

/// The rules that draw the styles, without the comment that heads the file.
pub fn stylesheet() -> &'static str {
    CSS.split_once("*/").map_or(CSS, |(_, rules)| rules.trim_start())
}

/// The drawings of the marks, built by `tools/quotes`.
pub fn marks() -> &'static [Drawing] {
    static MARKS: OnceLock<Vec<Drawing>> = OnceLock::new();
    MARKS.get_or_init(|| {
        serde_json::from_str(include_str!("../../../src/features/Quotes/marks.json"))
            .expect("marks.json is built with the application")
    })
}

/// The paragraphs of a quote: the document keeps them as lines of one text.
pub fn paragraphs(spans: &[Span]) -> Vec<Vec<Span>> {
    let mut out = vec![Vec::new()];
    for span in spans {
        if span.image.is_some() {
            out.last_mut().expect("at least one paragraph").push(span.clone());
            continue;
        }
        for (i, line) in span.text.split('\n').enumerate() {
            if i > 0 {
                out.push(Vec::new());
            }
            if !line.is_empty() {
                let last = out.len() - 1;
                out[last].push(Span::new(line, span.marks.clone()));
            }
        }
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::project::document::Mark as TextMark;

    #[test]
    fn every_style_has_its_mark_and_its_rules() {
        for style in &STYLES {
            assert_eq!(style.mark.drawing().id, style.mark.drawing, "{}", style.id);
            assert!(stylesheet().contains(&format!("blockquote.quote-{} {{", style.id)), "{}", style.id);
        }
    }

    #[test]
    fn unknown_styles_are_the_first() {
        assert_eq!(find("").id, "classic");
        assert_eq!(find("from-the-future").id, "classic");
        assert_eq!(find("modern").id, "modern");
    }

    #[test]
    fn lines_become_paragraphs_and_keep_their_marks() {
        let spans = [
            Span::new("One ", vec![]),
            Span::new("two\nthree", vec![TextMark::Bold]),
            Span::new("\n— Ana", vec![]),
        ];
        let p = paragraphs(&spans);
        let text: Vec<String> = p.iter().map(|l| l.iter().map(|s| s.text.as_str()).collect()).collect();
        assert_eq!(text, ["One two", "three", "— Ana"]);
        assert_eq!(p[1][0].marks, [TextMark::Bold]);
    }
}
