//! A drawing as PDF drawing operators.

use super::{Drawing, Segment};

/// Draws it `width` points wide with its top left corner at (`x`,
/// `top`), measured from the bottom left of the page.
pub fn pdf(drawing: &Drawing, x: f32, top: f32, width: f32) -> String {
    let k = width / drawing.w;
    let at = |p: &[f32]| format!("{:.2} {:.2}", x + p[0] * k, top - p[1] * k);
    let mut out = String::from("q 1 J 1 j\n");
    for part in &drawing.parts {
        if let Some(stroke) = part.s {
            out.push_str(&format!("{:.2} w\n", stroke * k));
        }
        for s in part.segments() {
            match s {
                Segment::Move(p) => out.push_str(&format!("{} m ", at(&p))),
                Segment::Line(p) => out.push_str(&format!("{} l ", at(&p))),
                Segment::Curve(p) => {
                    out.push_str(&format!("{} {} {} c ", at(&p[0..2]), at(&p[2..4]), at(&p[4..6])))
                }
                Segment::Close => out.push_str("h "),
            }
        }
        out.push_str(match (part.s, part.e) {
            (Some(_), _) => "S\n",
            (None, 1) => "f*\n",
            (None, _) => "f\n",
        });
    }
    out.push_str("Q\n");
    out
}
