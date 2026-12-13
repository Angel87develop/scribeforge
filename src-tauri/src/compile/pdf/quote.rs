//! Quotes in their styles: a box drawn behind the text, with its mark.

use super::{layout_lines, span_pieces, Align, Builder, PPara, Pager, Sty};
use crate::artwork;
use crate::project::document::{ParaAttrs, Span};
use crate::quotes::{Frame, Place, Rule, Style};

const THIN: f32 = 0.6;
/// Greys, from 0 (black) to 1.
const THIN_GREY: f32 = 0.75;
const DOUBLE_GREY: f32 = 0.6;
const FAINT_GREY: f32 = 0.65;

/// How far a control point lies from the ends of a quarter of a circle.
const ARC: f32 = 0.5523;

/// A rectangle by its left and top edges. The axis of a PDF page goes up.
#[derive(Clone, Copy)]
struct Area {
    x: f32,
    top: f32,
    w: f32,
    h: f32,
}

impl Builder<'_> {
    pub(super) fn quote(&self, style: &'static Style, attrs: &ParaAttrs, spans: &[Span]) -> PPara {
        let base = Sty { bold: style.bold, italic: style.italic, sans: style.sans, ..Sty::default() };
        let align = match attrs.align.as_deref() {
            Some("left") => Align::Left,
            Some("right") => Align::Right,
            Some("justify") => Align::Justify,
            _ => Align::Center,
        };
        let size = self.s.font_size;
        let mut p = self.para(&span_pieces(spans, self.s.keep_formatting, base), size * style.scale, align);
        p.quote = Some(style);
        p.space_before = self.leading(size) * 0.8;
        p.space_after = p.space_before + self.s.paragraph_spacing;
        p
    }
}

impl Pager<'_> {
    /// Keeps the quote on one page when it fits; otherwise each page gets its
    /// part of the text in a box of its own.
    pub(super) fn quote(&mut self, p: &PPara, style: &Style) {
        let page_has_content = self.pages.last().is_some_and(|pg| !pg.is_empty());
        if self.pages.is_empty() || (p.page_break && page_has_content) {
            self.new_page();
        }
        let [top, right, bottom, left] = style.padding.map(|v| v * p.size);
        let (margins, width) = ((self.left, self.right), self.avail());
        let lines = layout_lines(p, self.m, (width - left - right).max(width * 0.4));

        let whole = top + lines.len() as f32 * p.leading + bottom;
        let page = self.page_h - self.top - self.bottom;
        let least = top + lines.len().min(2) as f32 * p.leading + bottom;
        let needed = p.space_before + if whole <= page { whole } else { least };
        if !self.at_page_top() {
            if self.y - needed < self.bottom {
                self.new_page();
            } else {
                self.y -= p.space_before;
            }
        }

        let mut rest = lines.as_slice();
        let mut first = true;
        loop {
            let room = (self.y - self.bottom - top - bottom) / p.leading;
            let mut fit = rest.len().min((room + 0.01).max(1.0) as usize);
            // Do not leave the last line alone on the next page.
            if fit > 2 && rest.len() - fit == 1 {
                fit -= 1;
            }
            let (now, later) = rest.split_at(fit);
            let area =
                Area { x: margins.0, top: self.y, w: width, h: top + now.len() as f32 * p.leading + bottom };
            let ops = draw_box(style, area, p.size, first, later.is_empty());
            self.cur().extend_from_slice(ops.as_bytes());

            self.y -= top;
            (self.left, self.right) = (margins.0 + left, margins.1 + right);
            for line in now {
                self.draw_line(p, line, false);
            }
            (self.left, self.right) = margins;
            self.y -= bottom;
            if later.is_empty() {
                break;
            }
            rest = later;
            first = false;
            self.new_page();
        }
        self.y -= p.space_after;
    }
}

/// Everything but the text. `first` and `last` tell which part of a quote
/// divided between pages this is.
fn draw_box(style: &Style, a: Area, em: f32, first: bool, last: bool) -> String {
    let outline = rounded(a, style.corners.map(|r| r * em));
    let mut out = String::from("q\n");
    if let Some(grey) = style.fill {
        out.push_str(&format!("{grey} g {outline}f\n"));
    }
    let frame = match style.frame {
        Frame::Thin => THIN_GREY,
        Frame::Double => DOUBLE_GREY,
    };
    out.push_str(&format!("{THIN} w {frame} G {outline}S\n"));
    if style.frame == Frame::Double {
        let inner = Area { x: a.x + 2.0, top: a.top - 2.0, w: a.w - 4.0, h: a.h - 4.0 };
        out.push_str(&format!("{}S\n", rounded(inner, style.corners.map(|r| (r * em - 2.0).max(0.0)))));
    }
    if style.band > 0.0 {
        let (x, y, w, h) = (a.x, a.top - a.h, style.band * em, a.h);
        out.push_str(&format!("q {outline}W n 0 g {x:.2} {y:.2} {w:.2} {h:.2} re f Q\n"));
    }

    let mut rule = |x0: f32, y0: f32, x1: f32, y1: f32| {
        out.push_str(&format!("{THIN} w {THIN_GREY} G {x0:.2} {y0:.2} m {x1:.2} {y1:.2} l S\n"));
    };
    let floor = a.top - a.h;
    match style.rule {
        Rule::Below if last => {
            let y = floor + 0.8 * em;
            rule(a.x + 2.6 * em, y, a.x + a.w - 1.2 * em, y);
        }
        Rule::DoubleBelow if last => {
            for y in [floor + em, floor + em + 1.8] {
                rule(a.x + a.w * 0.25, y, a.x + a.w * 0.75, y);
            }
        }
        Rule::Beside => {
            let x = a.x + 2.7 * em;
            rule(x, a.top - em, x, floor + em);
        }
        _ => {}
    }

    let mark = &style.mark;
    if if mark.place == Place::End { last } else { first } {
        let (w, h) = mark.drawing().size(em * mark.scale, a.w);
        let (x, top) = match mark.place {
            Place::Corner => (a.x + (style.band + 0.9) * em, a.top - 0.55 * em),
            Place::Above => (a.x + (a.w - w) / 2.0, a.top - 0.8 * em),
            Place::Side => (a.x + em, a.top - (a.h - h) / 2.0),
            Place::End => (a.x + a.w - em - w, floor + 0.8 * em + h),
        };
        let grey = if mark.faint { FAINT_GREY } else { 0.0 };
        out.push_str(&format!("{grey} g {grey} G {}", artwork::pdf(mark.drawing(), x, top, w)));
    }
    out.push_str("Q\n");
    out
}

/// Path of a rectangle with round corners. Corners that do not fit together
/// on a side shrink all alike, as in a stylesheet.
fn rounded(a: Area, corners: [f32; 4]) -> String {
    let [tl, tr, br, bl] = corners;
    let fit = [a.w / (tl + tr), a.h / (tr + br), a.w / (br + bl), a.h / (bl + tl)]
        .into_iter()
        .fold(1.0_f32, |k, v| if v.is_finite() { k.min(v) } else { k });
    let [tl, tr, br, bl] = corners.map(|r| r * fit);
    let (l, r, t, b) = (a.x, a.x + a.w, a.top, a.top - a.h);
    let mut out = format!("{:.2} {t:.2} m {:.2} {t:.2} l ", l + tl, r - tr);
    // Each corner: where it starts, the corner itself, where it ends.
    let mut corner = |x0: f32, y0: f32, cx: f32, cy: f32, x1: f32, y1: f32| {
        let pull = |from: f32, to: f32| from + (to - from) * ARC;
        out.push_str(&format!(
            "{x0:.2} {y0:.2} l {:.2} {:.2} {:.2} {:.2} {x1:.2} {y1:.2} c ",
            pull(x0, cx),
            pull(y0, cy),
            pull(x1, cx),
            pull(y1, cy),
        ));
    };
    corner(r - tr, t, r, t, r, t - tr);
    corner(r, b + br, r, b, r - br, b);
    corner(l + bl, b, l, b, l, b + bl);
    corner(l, t - tl, l, t, l + tl, t);
    out.push_str("h ");
    out
}
