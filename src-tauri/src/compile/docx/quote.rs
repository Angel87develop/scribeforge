//! Quotes in their styles: a table of one row, the only box Word, LibreOffice
//! and Google Docs all draw with a background, a frame and space around the
//! text. Word has no round corners for tables.

use super::{runs_on, text_width, Base, Writer};
use crate::project::document::{ParaAttrs, Span};
use crate::quotes::{paragraphs, Frame, Place, Rule, Style};

const THIN: &str = "BFBFBF";
const DOUBLE: &str = "999999";

/// Points to twentieths of a point, the unit of sizes in Word.
fn twentieths(points: f32) -> i64 {
    (points * 20.0).round() as i64
}

/// A cell border, `width` in points.
fn border(side: &str, kind: &str, width: f32, color: &str) -> String {
    format!(
        "<w:{side} w:val=\"{kind}\" w:sz=\"{}\" w:space=\"0\" w:color=\"{color}\"/>",
        (width * 8.0).round() as i64
    )
}

/// An empty paragraph this high. It keeps the table away from the text and
/// from another table, which would join it.
fn space(points: f32, page_break: bool) -> String {
    format!(
        "<w:p><w:pPr>{}<w:spacing w:before=\"0\" w:after=\"0\" w:line=\"{}\" w:lineRule=\"exact\"/>\
         <w:ind w:firstLine=\"0\"/></w:pPr></w:p>\n",
        if page_break { "<w:pageBreakBefore/>" } else { "" },
        twentieths(points),
    )
}

struct Cell {
    width: f32,
    borders: String,
    /// Space around the text: top, right, bottom, left, in points.
    margins: [f32; 4],
    centred: bool,
    content: String,
}

impl Cell {
    fn xml(&self, fill: Option<f32>) -> String {
        let shade = fill.map_or(String::new(), |grey| {
            let v = (grey * 255.0).round() as u8;
            format!("<w:shd w:val=\"clear\" w:color=\"auto\" w:fill=\"{v:02X}{v:02X}{v:02X}\"/>")
        });
        let [top, right, bottom, left] = self.margins.map(twentieths);
        format!(
            "<w:tc><w:tcPr><w:tcW w:w=\"{w}\" w:type=\"dxa\"/><w:tcBorders>{borders}</w:tcBorders>{shade}\
             <w:tcMar><w:top w:w=\"{top}\" w:type=\"dxa\"/><w:left w:w=\"{left}\" w:type=\"dxa\"/>\
             <w:bottom w:w=\"{bottom}\" w:type=\"dxa\"/><w:right w:w=\"{right}\" w:type=\"dxa\"/></w:tcMar>\
             <w:vAlign w:val=\"{valign}\"/></w:tcPr>{content}</w:tc>",
            w = twentieths(self.width),
            borders = self.borders,
            valign = if self.centred { "center" } else { "top" },
            content = self.content,
        )
    }
}

impl Writer<'_> {
    pub(super) fn quote(&mut self, style: &'static Style, attrs: &ParaAttrs, spans: &[Span]) {
        let em = self.s.font_size * style.scale;
        let width = text_width(self.s);
        let [top, right, bottom, left] = style.padding.map(|v| v * em);

        let mark = &style.mark;
        let drawing = mark.drawing();
        let (w, h) = drawing.size(em * mark.scale, width);
        let picture = self.picture(drawing, (w, h), "Quotation mark", mark.faint);
        // The mark in a paragraph of its own, as high as the mark.
        let mark_para = |align: &str, before: f32, after: f32, runs: &str| {
            format!(
                "<w:p><w:pPr><w:keepNext/><w:spacing w:before=\"{}\" w:after=\"{}\" w:line=\"240\" w:lineRule=\"auto\"/>\
                 <w:ind w:firstLine=\"0\"/><w:jc w:val=\"{align}\"/><w:rPr><w:sz w:val=\"2\"/></w:rPr></w:pPr>{runs}</w:p>",
                twentieths(before),
                twentieths(after),
            )
        };

        let align = match attrs.align.as_deref() {
            Some("left") => "left",
            Some("right") => "right",
            Some("justify") => "both",
            _ => "center",
        };
        let base = Base {
            bold: style.bold,
            italic: style.italic,
            sans: style.sans,
            size: (style.scale != 1.0).then_some(em),
        };
        let mut text = String::new();
        for p in paragraphs(spans) {
            text.push_str(&format!(
                "<w:p><w:pPr><w:spacing w:before=\"0\" w:after=\"0\"/><w:ind w:firstLine=\"0\"/>\
                 <w:jc w:val=\"{align}\"/></w:pPr>{}</w:p>",
                runs_on(&base, &p, self.s.keep_formatting)
            ));
        }
        // A line under the text: the lower edge of an empty paragraph.
        let mut rule = |kind: &str, height: f32, inset: f32| {
            let inset = twentieths(inset);
            text.push_str(&format!(
                "<w:p><w:pPr><w:pBdr><w:bottom w:val=\"{kind}\" w:sz=\"4\" w:space=\"0\" w:color=\"{THIN}\"/></w:pBdr>\
                 <w:spacing w:before=\"0\" w:after=\"0\" w:line=\"{}\" w:lineRule=\"exact\"/>\
                 <w:ind w:left=\"{inset}\" w:right=\"{inset}\" w:firstLine=\"0\"/></w:pPr></w:p>",
                twentieths(height)
            ));
        };
        let mut below = bottom;
        match style.rule {
            Rule::Below => {
                rule("single", 0.8 * em, 0.0);
                below = 0.8 * em;
            }
            Rule::DoubleBelow => {
                rule("double", 0.8 * em, (width * 0.5 - left).max(0.0) * 0.5);
                below = em;
            }
            Rule::None | Rule::Beside => {}
        }

        let (kind, thick, color) = match style.frame {
            Frame::Thin => ("single", 0.5, THIN),
            Frame::Double => ("double", 0.5, DOUBLE),
        };
        let edge = |side: &str| border(side, kind, thick, color);
        let start = if style.band > 0.0 { border("left", "single", style.band * em, "000000") } else { edge("left") };

        let cells = match mark.place {
            // The mark has a column of its own, as wide as the space it takes.
            Place::Side => {
                let divider = match style.rule {
                    Rule::Beside => border("left", "single", 0.5, THIN),
                    _ => "<w:left w:val=\"nil\"/>".to_string(),
                };
                let column = if style.rule == Rule::Beside { 2.7 * em } else { left };
                vec![
                    Cell {
                        width: column,
                        borders: format!("{}{start}{}<w:right w:val=\"nil\"/>", edge("top"), edge("bottom")),
                        margins: [0.0, 0.0, 0.0, em],
                        centred: true,
                        content: mark_para("left", 0.0, 0.0, &picture),
                    },
                    Cell {
                        width: width - column,
                        borders: format!("{}{divider}{}{}", edge("top"), edge("bottom"), edge("right")),
                        margins: [top, right, bottom, left - column],
                        centred: true,
                        content: text,
                    },
                ]
            }
            place => {
                let (above, content) = match place {
                    // Beside the first line, outside the space of the text.
                    Place::Corner => {
                        let lift = (top - 0.6 * em - h).max(0.0);
                        (0.6 * em, format!("{}{text}", mark_para("left", 0.0, lift, &picture)))
                    }
                    Place::Above => {
                        let gap = (top - 0.8 * em - h).max(0.2 * em);
                        (0.8 * em, format!("{}{text}", mark_para("center", 0.0, gap, &picture)))
                    }
                    _ => {
                        below = 0.6 * em;
                        (top, format!("{text}{}", mark_para("right", 0.0, 0.0, &picture)))
                    }
                };
                vec![Cell {
                    width,
                    borders: format!("{}{start}{}{}", edge("top"), edge("bottom"), edge("right")),
                    margins: [above, right, below, left],
                    centred: false,
                    content,
                }]
            }
        };

        let gap = self.s.font_size * self.s.line_spacing * 0.8;
        self.body.push_str(&space(gap, self.pending_break));
        self.pending_break = false;
        let grid: String = cells.iter().map(|c| format!("<w:gridCol w:w=\"{}\"/>", twentieths(c.width))).collect();
        let row: String = cells.iter().map(|c| c.xml(style.fill)).collect();
        self.body.push_str(&format!(
            "<w:tbl><w:tblPr><w:tblW w:w=\"{}\" w:type=\"dxa\"/><w:jc w:val=\"center\"/><w:tblLayout w:type=\"fixed\"/>\
             </w:tblPr><w:tblGrid>{grid}</w:tblGrid><w:tr><w:trPr><w:cantSplit/></w:trPr>{row}</w:tr></w:tbl>\n",
            twentieths(width),
        ));
        self.body.push_str(&space(gap, false));
    }
}
