//! The cover as a PDF for the printer: one page with the whole sheet, what
//! goes beyond the cut included.
//!
//! The drawings arrive as a picture made by the interface. The letters and
//! the bars of the ISBN go over it as what they are, so they are sharp at any
//! size, with the part of each font that they use.

use serde::Deserialize;

use crate::compile::letters::encode;
use crate::compile::pdf::{add_fonts, pdf_string, Embedded, FileFont, Objects};
use crate::fonts;

const PT: f32 = 72.0 / 25.4;

/// The sheet, in millimetres from its top left corner.
#[derive(Debug, Clone, Default, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct Printed {
    pub title: String,
    pub author: String,
    /// With what goes beyond the cut.
    pub width: f32,
    pub height: f32,
    pub bleed: f32,
    /// Where it is folded: from the left.
    pub folds: Vec<f32>,
    /// Draw the lines for cutting and folding, outside the sheet.
    pub marks: bool,
    /// What goes over the picture.
    pub over: Vec<Mark>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(tag = "kind", rename_all = "lowercase")]
pub enum Mark {
    /// One line of text.
    Text {
        text: String,
        font: String,
        bold: bool,
        italic: bool,
        /// In points.
        size: f32,
        /// Where its first letter rests.
        x: f32,
        y: f32,
        /// In degrees, as the hands of a clock.
        turn: f32,
        color: [f32; 3],
        /// Where each letter begins, in points from the first one.
        at: Vec<f32>,
    },
    /// The bars of a code: the place and the size of each one.
    Bars { bars: Vec<[f32; 4]>, x: f32, y: f32, turn: f32, color: [f32; 3] },
}

struct UsedFont {
    font: Embedded,
    /// 0 regular, 1 bold, 2 italic, 3 both. The family could lack it.
    wanted: usize,
    used: [bool; 256],
}

/// `picture` is a JPEG of the whole sheet, `size` points wide and high.
/// `None` when a font is not installed: a file without its letters is refused
/// by the printer.
pub fn write(sheet: &Printed, picture: &[u8], size: (u32, u32)) -> Option<Vec<u8>> {
    // Room around it for the marks.
    let around = if sheet.marks { 8.0 } else { 0.0 };
    let (w, h) = (sheet.width * PT, sheet.height * PT);
    let off = around * PT;
    let (page_w, page_h) = (w + off * 2.0, h + off * 2.0);

    let mut fonts: Vec<UsedFont> = Vec::new();
    let mut ops = format!("q {w:.3} 0 0 {h:.3} {off:.3} {off:.3} cm /Picture Do Q\n").into_bytes();
    let place = |x: f32, y: f32, turn: f32| {
        let (sin, cos) = (-turn).to_radians().sin_cos();
        format!("{cos:.5} {sin:.5} {:.5} {cos:.5} {:.3} {:.3}", -sin, off + x * PT, page_h - off - y * PT)
    };
    for mark in &sheet.over {
        match mark {
            Mark::Bars { bars, x, y, turn, color: [r, g, b] } => {
                ops.extend_from_slice(format!("q {} cm {r:.3} {g:.3} {b:.3} rg\n", place(*x, *y, *turn)).as_bytes());
                for [x, y, w, h] in bars {
                    ops.extend_from_slice(format!("{:.4} {:.4} {:.4} {:.4} re\n", x * PT, -(y + h) * PT, w * PT, h * PT).as_bytes());
                }
                ops.extend_from_slice(b"f Q\n");
            }
            Mark::Text { text, font, bold, italic, size, x, y, turn, color: [r, g, b], at } => {
                let wanted = *bold as usize + 2 * *italic as usize;
                let name = fonts::find(font)?;
                let n = match fonts.iter().position(|f| f.font.family == name && f.wanted == wanted) {
                    Some(n) => n,
                    None => {
                        let (face, style) = fonts::load(name, wanted)?;
                        fonts.push(UsedFont { font: Embedded { face, family: name.into(), style }, wanted, used: [false; 256] });
                        fonts.len() - 1
                    }
                };
                let UsedFont { font, used, .. } = &mut fonts[n];
                let letters = encode(text);
                letters.iter().for_each(|l| used[*l as usize] = true);
                ops.extend_from_slice(
                    format!("BT /F{} {size:.3} Tf {r:.3} {g:.3} {b:.3} rg {} Tm [", n + 1, place(*x, *y, *turn)).as_bytes(),
                );
                // Each letter goes where the interface has it: the pairs that
                // go close together, and the room between letters.
                let mut pen = 0.0;
                for (i, letter) in letters.iter().enumerate() {
                    let here = at.get(i).copied().unwrap_or(pen);
                    let back = (pen - here) / size * 1000.0;
                    if back.abs() > 0.05 {
                        ops.extend_from_slice(format!("{back:.1} ").as_bytes());
                        pen = here;
                    }
                    pdf_string(&[*letter], &mut ops);
                    pen += font.face.widths[*letter as usize] * size / 1000.0;
                }
                ops.extend_from_slice(b"] TJ ET\n");
            }
        }
    }
    if sheet.marks {
        ops.extend_from_slice(&cutting_marks(sheet, page_w, page_h, off));
    }

    let mut out = Objects::new();
    // After the catalog: the list of pages, the page, what is drawn on it,
    // the picture and what the file is. The fonts go last.
    let (pages, page, drawn, shown, about) = (2, 3, 4, 5, 6);
    let first_font = about + 1;
    out.add(format!("<< /Type /Catalog /Pages {pages} 0 R >>").as_bytes());
    out.add(format!("<< /Type /Pages /Kids [{page} 0 R] /Count 1 >>").as_bytes());
    let names: String = (0..fonts.len()).map(|i| format!("/F{} {} 0 R ", i + 1, first_font + i)).collect();
    let bleed = sheet.bleed * PT;
    let area = |inset: f32| format!("[{:.3} {:.3} {:.3} {:.3}]", off + inset, off + inset, page_w - off - inset, page_h - off - inset);
    out.add(
        format!(
            "<< /Type /Page /Parent {pages} 0 R /MediaBox [0 0 {page_w:.3} {page_h:.3}] /BleedBox {} /TrimBox {} \
             /Resources << /Font << {names}>> /XObject << /Picture {shown} 0 R >> >> /Contents {drawn} 0 R >>",
            area(0.0),
            area(bleed)
        )
        .as_bytes(),
    );
    out.add_squeezed("", &ops);
    out.add_stream(
        &format!(
            "/Type /XObject /Subtype /Image /Width {} /Height {} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode ",
            size.0, size.1
        ),
        picture,
    );
    out.add_about(&sheet.title, &sheet.author);
    let fonts: Vec<(usize, FileFont)> = fonts.iter().map(|f| FileFont::Carried(&f.font, &f.used)).enumerate().collect();
    add_fonts(&mut out, &fonts);
    Some(out.finish(about))
}

/// Short lines at the corners, where the sheet is cut, and over each fold.
fn cutting_marks(sheet: &Printed, page_w: f32, page_h: f32, off: f32) -> Vec<u8> {
    let mut ops = String::from("q 0.25 w 0 G\n");
    let mut line = |x0: f32, y0: f32, x1: f32, y1: f32| ops.push_str(&format!("{x0:.3} {y0:.3} m {x1:.3} {y1:.3} l S\n"));
    let cut = off + sheet.bleed * PT;
    let long = 5.0 * PT;
    let gap = off - 1.0 * PT;
    for x in [cut, page_w - cut] {
        line(x, gap, x, gap - long);
        line(x, page_h - gap, x, page_h - gap + long);
    }
    for y in [cut, page_h - cut] {
        line(gap, y, gap - long, y);
        line(page_w - gap, y, page_w - gap + long, y);
    }
    ops.push_str("[2 2] 0 d\n");
    let mut line = |x: f32, y0: f32, y1: f32| ops.push_str(&format!("{x:.3} {y0:.3} m {x:.3} {y1:.3} l S\n"));
    for fold in &sheet.folds {
        let x = off + fold * PT;
        line(x, gap, gap - long);
        line(x, page_h - gap, page_h - gap + long);
    }
    ops.push_str("Q\n");
    ops.into_bytes()
}
