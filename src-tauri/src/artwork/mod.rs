//! Small black vector drawings: the ornaments of the scene breaks and the
//! marks of the quotes.
//!
//! They are drawn by scripts in `tools/` and shared with the interface as JSON
//! files, so the screen and the compiled files show the same shapes.
//!
//! - `svg`: a drawing as inline SVG, for HTML and EPUB.
//! - `pdf`: the same as PDF drawing operators.
//! - `png`: the same as a picture, for DOCX.

mod pdf;
mod png;
mod svg;

pub use pdf::pdf;
pub use png::png;
pub use svg::svg;

use serde::Deserialize;

/// Units per em: the drawings scale with the size of the text.
const EM: f32 = 400.0;

#[derive(Debug, Deserialize)]
pub struct Drawing {
    pub id: String,
    /// Size of the drawing, in units. The origin is the top left.
    w: f32,
    h: f32,
    parts: Vec<Part>,
}

/// One path: a stroke when it has a width, otherwise a filled shape.
#[derive(Debug, Deserialize)]
struct Part {
    /// SVG path data made only of absolute M, L, C and Z commands.
    d: String,
    /// Stroke width, with round caps and joins.
    #[serde(default)]
    s: Option<f32>,
    /// 1 when overlapping outlines cut holes (the even-odd rule).
    #[serde(default)]
    e: u8,
}

#[derive(Debug, Clone, Copy, PartialEq)]
enum Segment {
    Move([f32; 2]),
    Line([f32; 2]),
    Curve([f32; 6]),
    Close,
}

impl Drawing {
    /// Width and height when one em measures `em`, shrunk to fit `max_width`.
    pub fn size(&self, em: f32, max_width: f32) -> (f32, f32) {
        let scale = (em / EM).min(max_width / self.w);
        (self.w * scale, self.h * scale)
    }
}

impl Part {
    fn segments(&self) -> Vec<Segment> {
        let mut out = Vec::new();
        let mut rest = self.d.as_str();
        while let Some(cmd) = rest.chars().next() {
            let end = rest[1..].find(char::is_alphabetic).map_or(rest.len(), |i| i + 1);
            let n: Vec<f32> = rest[1..end]
                .split([' ', ','])
                .filter_map(|v| v.parse().ok())
                .collect();
            match (cmd, n.as_slice()) {
                ('M', &[x, y]) => out.push(Segment::Move([x, y])),
                ('L', &[x, y]) => out.push(Segment::Line([x, y])),
                ('C', &[a, b, c, d, x, y]) => out.push(Segment::Curve([a, b, c, d, x, y])),
                ('Z', &[]) => out.push(Segment::Close),
                _ => debug_assert!(false, "unexpected path data: {}", &rest[..end]),
            }
            rest = &rest[end..];
        }
        out
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn every_drawing_can_be_drawn() {
        for d in crate::scene_breaks::all().iter().chain(crate::quotes::marks()) {
            assert!(d.w > 0.0 && d.h > 0.0, "{} has no size", d.id);
            for p in &d.parts {
                let segments = p.segments();
                assert!(matches!(segments.first(), Some(Segment::Move(_))), "{}", d.id);
                assert!(segments.len() > 1, "{}", d.id);
                for s in segments {
                    let points: &[f32] = match &s {
                        Segment::Move(p) | Segment::Line(p) => p,
                        Segment::Curve(p) => p,
                        Segment::Close => &[],
                    };
                    // Control points may lie outside the drawing, not far.
                    for xy in points.chunks(2) {
                        assert!(xy[0] > -d.w && xy[0] < d.w * 2.0, "{}", d.id);
                        assert!(xy[1] > -d.h - EM && xy[1] < d.h * 2.0 + EM, "{}", d.id);
                    }
                }
            }
        }
    }

    #[test]
    fn wide_drawings_shrink_to_fit() {
        let d = crate::scene_breaks::find("swelled-rule");
        let (w, h) = d.size(12.0, 1000.0);
        assert!(w > 90.0);
        let (small_w, small_h) = d.size(12.0, 50.0);
        assert_eq!(small_w, 50.0);
        assert!((small_h / h - small_w / w).abs() < 0.001);
    }
}
