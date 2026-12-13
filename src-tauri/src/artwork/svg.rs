//! A drawing as inline SVG. It takes the colour and the size of the text.

use super::{Drawing, EM};

/// XHTML-safe markup, so the EPUB writer can use it too.
pub fn svg(drawing: &Drawing) -> String {
    let mut out = format!(
        "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 {w} {h}\" \
         style=\"width: {we:.2}em; height: {he:.2}em\" aria-hidden=\"true\">",
        w = drawing.w,
        h = drawing.h,
        we = drawing.w / EM,
        he = drawing.h / EM,
    );
    for p in &drawing.parts {
        match p.s {
            Some(width) => out.push_str(&format!(
                "<path d=\"{}\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"{width}\" \
                 stroke-linecap=\"round\" stroke-linejoin=\"round\"/>",
                p.d
            )),
            None => {
                let rule = if p.e == 1 { " fill-rule=\"evenodd\"" } else { "" };
                out.push_str(&format!("<path d=\"{}\" fill=\"currentColor\"{rule}/>", p.d));
            }
        }
    }
    out.push_str("</svg>");
    out
}
