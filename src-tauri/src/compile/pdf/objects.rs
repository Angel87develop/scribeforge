//! What every PDF file of ours is made of: its objects, the fonts that go in
//! it, the cross-reference table and the trailer. The book (`file`) and its
//! cover (`crate::cover`) are written with it.

use std::io::Write;

use flate2::write::ZlibEncoder;
use flate2::Compression;

use super::super::letters::encode;
use super::fonts::Embedded;
use super::pager::pdf_string;
use crate::fonts::subset;

pub struct Objects {
    out: Vec<u8>,
    offsets: Vec<usize>,
}

impl Objects {
    pub fn new() -> Self {
        Objects { out: b"%PDF-1.4\n%\xE2\xE3\xCF\xD3\n".to_vec(), offsets: Vec::new() }
    }

    /// The number of the next one.
    pub fn next(&self) -> usize {
        self.offsets.len() + 1
    }

    pub fn add(&mut self, body: &[u8]) -> usize {
        let n = self.next();
        self.offsets.push(self.out.len());
        self.out.extend_from_slice(format!("{n} 0 obj\n").as_bytes());
        self.out.extend_from_slice(body);
        self.out.extend_from_slice(b"\nendobj\n");
        n
    }

    /// `keys` go before its length.
    pub fn add_stream(&mut self, keys: &str, data: &[u8]) -> usize {
        let mut body = format!("<< {keys}/Length {} >>\nstream\n", data.len()).into_bytes();
        body.extend_from_slice(data);
        body.extend_from_slice(b"\nendstream");
        self.add(&body)
    }

    pub fn add_squeezed(&mut self, keys: &str, data: &[u8]) -> usize {
        self.add_stream(&format!("{keys}/Filter /FlateDecode "), &squeeze(data))
    }

    /// What the file is, for whoever asks for its properties.
    pub fn add_about(&mut self, title: &str, author: &str) -> usize {
        let mut info = b"<< /Producer (ScribeForge) /Title ".to_vec();
        pdf_string(&encode(title), &mut info);
        if !author.is_empty() {
            info.extend_from_slice(b" /Author ");
            pdf_string(&encode(author), &mut info);
        }
        info.extend_from_slice(format!(" /CreationDate (D:{}Z) >>", chrono::Utc::now().format("%Y%m%d%H%M%S")).as_bytes());
        self.add(&info)
    }

    /// The whole file. The first object is the catalog, and `about` is the
    /// one of `add_about`.
    pub fn finish(self, about: usize) -> Vec<u8> {
        let Objects { mut out, offsets } = self;
        let table = out.len();
        out.extend_from_slice(format!("xref\n0 {}\n0000000000 65535 f \n", offsets.len() + 1).as_bytes());
        for off in &offsets {
            out.extend_from_slice(format!("{off:010} 00000 n \n").as_bytes());
        }
        out.extend_from_slice(
            format!("trailer\n<< /Size {} /Root 1 0 R /Info {about} 0 R >>\nstartxref\n{table}\n%%EOF\n", offsets.len() + 1).as_bytes(),
        );
        out
    }
}

/// A font of the file: one that goes in it, with the letters that are used,
/// or the name of one that every PDF reader has.
pub enum FileFont<'a> {
    Carried(&'a Embedded, &'a [bool; 256]),
    Known(&'static str),
}

/// Adds the fonts: first one object for each, in their order, and then what
/// those that are carried need. `tags` tells the parts of fonts apart.
pub fn add_fonts(out: &mut Objects, fonts: &[(usize, FileFont)]) {
    let mut described = out.next() + fonts.len();
    for (tag, font) in fonts {
        let body = match font {
            FileFont::Carried(font, _) => {
                described += 2;
                let widths: Vec<String> = (32..256).map(|b| format!("{:.1}", font.face.widths[b])).collect();
                format!(
                    "<< /Type /Font /Subtype /TrueType /BaseFont /{} /FirstChar 32 /LastChar 255 /Widths [{}] \
                     /Encoding /WinAnsiEncoding /FontDescriptor {} 0 R >>",
                    name(font, *tag),
                    widths.join(" "),
                    described - 2
                )
            }
            FileFont::Known(name) => format!("<< /Type /Font /Subtype /Type1 /BaseFont /{name} /Encoding /WinAnsiEncoding >>"),
        };
        out.add(body.as_bytes());
    }
    for (tag, font) in fonts {
        let FileFont::Carried(font, used) = font else { continue };
        let drawings = subset(&font.face, used);
        out.add(descriptor(font, &name(font, *tag), out.next() + 1).as_bytes());
        out.add_squeezed(&format!("/Length1 {} ", drawings.len()), &drawings);
    }
}

/// How many objects `add_fonts` adds.
pub fn count_fonts(fonts: &[(usize, FileFont)]) -> usize {
    fonts.iter().map(|(_, f)| if matches!(f, FileFont::Carried(..)) { 3 } else { 1 }).sum()
}

/// Six letters tell a part of a font from the whole one.
fn name(font: &Embedded, tag: usize) -> String {
    let family: String = font.family.chars().filter(char::is_ascii_alphanumeric).collect();
    let style = ["", ",Bold", ",Italic", ",BoldItalic"][font.style];
    let letter = |n: usize| (b'A' + (n % 26) as u8) as char;
    let first = if tag < 26 { 'B' } else { letter(tag / 26 + 1) };
    format!("SCRI{first}{}+{family}{style}", letter(tag))
}

fn descriptor(font: &Embedded, name: &str, file: usize) -> String {
    let face = &font.face;
    let [x0, y0, x1, y1] = face.bounds;
    let flags = 32 + if font.style & 2 != 0 { 64 } else { 0 };
    format!(
        "<< /Type /FontDescriptor /FontName /{name} /Flags {flags} /FontBBox [{x0:.0} {y0:.0} {x1:.0} {y1:.0}] \
         /ItalicAngle {:.1} /Ascent {:.0} /Descent {:.0} /CapHeight {:.0} /StemV {} /FontFile2 {file} 0 R >>",
        face.slant,
        face.ascent,
        face.descent,
        face.capitals,
        if font.style & 1 != 0 { 140 } else { 80 },
    )
}

fn squeeze(data: &[u8]) -> Vec<u8> {
    let mut out = ZlibEncoder::new(Vec::new(), Compression::default());
    // Writing in memory does not fail.
    let _ = out.write_all(data);
    out.finish().unwrap_or_default()
}
