//! A drawing as a picture with a transparent background. Word cannot place
//! vector drawings that every other program opens as well.

use tiny_skia::{FillRule, LineCap, LineJoin, Paint, PathBuilder, Pixmap, Stroke, Transform};

use super::{Drawing, Segment};

/// Black on transparent, `width` pixels wide.
pub fn png(drawing: &Drawing, width: u32) -> Option<Vec<u8>> {
    let k = width as f32 / drawing.w;
    let mut pixmap = Pixmap::new(width, (drawing.h * k).ceil().max(1.0) as u32)?;
    let mut paint = Paint::default();
    paint.set_color_rgba8(0, 0, 0, 255);
    paint.anti_alias = true;
    let scale = Transform::from_scale(k, k);

    for part in &drawing.parts {
        let mut b = PathBuilder::new();
        for s in part.segments() {
            match s {
                Segment::Move([x, y]) => b.move_to(x, y),
                Segment::Line([x, y]) => b.line_to(x, y),
                Segment::Curve([x1, y1, x2, y2, x, y]) => b.cubic_to(x1, y1, x2, y2, x, y),
                Segment::Close => b.close(),
            }
        }
        let path = b.finish()?;
        match part.s {
            Some(width) => {
                let stroke = Stroke { width, line_cap: LineCap::Round, line_join: LineJoin::Round, ..Stroke::default() };
                pixmap.stroke_path(&path, &paint, &stroke, scale, None);
            }
            None => {
                let rule = if part.e == 1 { FillRule::EvenOdd } else { FillRule::Winding };
                pixmap.fill_path(&path, &paint, rule, scale, None);
            }
        }
    }
    pixmap.encode_png().ok()
}
