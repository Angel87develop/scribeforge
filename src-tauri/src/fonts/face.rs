//! Reads a TrueType font: what it is called, how wide its letters are and
//! where the drawing of each one is.

use std::fs::File;
use std::io::{Read, Seek, SeekFrom};
use std::ops::Range;
use std::path::Path;

use crate::compile::letters;

pub fn u16_at(d: &[u8], i: usize) -> Option<u16> {
    Some(u16::from_be_bytes(d.get(i..i + 2)?.try_into().ok()?))
}

pub fn i16_at(d: &[u8], i: usize) -> Option<i16> {
    u16_at(d, i).map(|v| v as i16)
}

pub fn u32_at(d: &[u8], i: usize) -> Option<u32> {
    Some(u32::from_be_bytes(d.get(i..i + 4)?.try_into().ok()?))
}

/// A font of a file, as it is listed.
pub struct Found {
    pub family: String,
    /// 0 regular, 1 bold, 2 italic, 3 bold italic.
    pub style: usize,
    pub at: usize,
}

/// What fonts a file has, reading only their names. Leaves out the ones that
/// could not be put in a document.
pub fn describe(path: &Path) -> Option<Vec<Found>> {
    let mut file = File::open(path).ok()?;
    let mut read = |at: usize, len: usize| -> Option<Vec<u8>> {
        let mut buf = vec![0; len.min(1 << 20)];
        file.seek(SeekFrom::Start(at as u64)).ok()?;
        file.read_exact(&mut buf).ok()?;
        Some(buf)
    };
    let head = read(0, 12)?;
    let starts = if head.starts_with(b"ttcf") {
        let n = (u32_at(&head, 8)? as usize).min(64);
        let list = read(12, n * 4)?;
        (0..n).filter_map(|i| u32_at(&list, i * 4).map(|v| v as usize)).collect()
    } else {
        vec![0]
    };
    let mut out = Vec::new();
    for at in starts {
        let Some(head) = read(at, 12) else { continue };
        let Some(records) = read(at + 12, u16_at(&head, 4)? as usize * 16) else { continue };
        let tables = directory(&records);
        let find = |tag: &[u8; 4]| tables.iter().find(|(t, _)| t == tag).map(|(_, r)| r.clone());
        let (Some(names), Some(os2), Some(cmap), Some(_)) = (find(b"name"), find(b"OS/2"), find(b"cmap"), find(b"glyf")) else { continue };
        let Some(os2) = read(os2.start, os2.len().min(96)) else { continue };
        // Its licence does not let it travel in a document.
        if u16_at(&os2, 8).is_some_and(|rights| rights & 0xF == 2 || rights & 0x200 != 0) {
            continue;
        }
        // Drawings instead of letters.
        if read(cmap.start, cmap.len().min(256)).and_then(|c| unicode_map(&c)).is_none() {
            continue;
        }
        let Some(family) = read(names.start, names.len()).and_then(|n| family_name(&n)) else { continue };
        let marks = u16_at(&os2, 62).unwrap_or(0);
        out.push(Found { family, style: usize::from(marks & 0x20 != 0) + 2 * usize::from(marks & 1 != 0), at });
    }
    Some(out)
}

/// The tables of a font and where they are in its file.
fn directory(records: &[u8]) -> Vec<([u8; 4], Range<usize>)> {
    records
        .chunks_exact(16)
        .filter_map(|r| {
            let (from, len) = (u32_at(r, 8)? as usize, u32_at(r, 12)? as usize);
            Some((r[..4].try_into().ok()?, from..from.checked_add(len)?))
        })
        .collect()
}

/// The name of the family of four that the font belongs to, in English when
/// it has it.
fn family_name(table: &[u8]) -> Option<String> {
    let (count, texts) = (u16_at(table, 2)? as usize, u16_at(table, 4)? as usize);
    let mut best: Option<(u8, String)> = None;
    for r in table.get(6..)?.chunks_exact(12).take(count) {
        let field = |i: usize| u16_at(r, i * 2).unwrap_or(0);
        if field(3) != 1 || field(0) != 3 {
            continue;
        }
        let (len, from) = (field(4) as usize, texts + field(5) as usize);
        let Some(text) = table.get(from..from + len) else { continue };
        let units: Vec<u16> = text.chunks_exact(2).map(|c| u16::from_be_bytes([c[0], c[1]])).collect();
        let rank = if field(2) == 0x409 { 0 } else { 1 };
        if best.as_ref().map_or(true, |(r, _)| rank < *r) {
            best = Some((rank, String::from_utf16_lossy(&units).trim().to_string()));
        }
    }
    best.map(|(_, name)| name).filter(|n| !n.is_empty() && !n.starts_with('@'))
}

/// Where the map from characters to drawings is, in the `cmap` table.
fn unicode_map(cmap: &[u8]) -> Option<usize> {
    (0..u16_at(cmap, 2)? as usize).find_map(|i| {
        let r = 4 + i * 8;
        (u16_at(cmap, r)? == 3 && u16_at(cmap, r + 2)? == 1).then(|| u32_at(cmap, r + 4).map(|v| v as usize))?
    })
}

/// A font, read whole.
pub struct Face {
    data: Vec<u8>,
    tables: Vec<([u8; 4], Range<usize>)>,
    /// For each byte of the text (see `letters`): which drawing it is, and its
    /// width in thousandths of the size of the text.
    pub glyphs: [u16; 256],
    pub widths: [f32; 256],
    /// The rest is in thousandths too.
    pub ascent: f32,
    pub descent: f32,
    pub capitals: f32,
    pub bounds: [f32; 4],
    pub slant: f32,
    long_offsets: bool,
}

impl Face {
    pub fn read(path: &Path, at: usize) -> Option<Face> {
        Face::parse(std::fs::read(path).ok()?, at)
    }

    pub fn parse(data: Vec<u8>, at: usize) -> Option<Face> {
        let count = u16_at(&data, at + 4)? as usize;
        let tables = directory(data.get(at + 12..at + 12 + count * 16)?);
        let mut face = Face {
            data,
            tables,
            glyphs: [0; 256],
            widths: [0.0; 256],
            ascent: 0.0,
            descent: 0.0,
            capitals: 0.0,
            bounds: [0.0; 4],
            slant: 0.0,
            long_offsets: false,
        };
        let (head, hhea) = (face.table(b"head")?, face.table(b"hhea")?);
        let units = u16_at(head, 18)?.max(1) as f32;
        let k = |v: i16| v as f32 * 1000.0 / units;
        let bounds = [36, 38, 40, 42].map(|i| i16_at(head, i).map_or(0.0, k));
        let long_offsets = u16_at(head, 50)? != 0;
        let (ascent, descent) = (k(i16_at(hhea, 4)?), k(i16_at(hhea, 6)?));
        let capitals = face.table(b"OS/2").filter(|t| u16_at(t, 0).is_some_and(|v| v >= 2)).and_then(|t| i16_at(t, 88)).map_or(700.0, k);
        let slant = face.table(b"post").and_then(|t| u32_at(t, 4)).map_or(0.0, |v| v as i32 as f32 / 65536.0);

        let (wide, hmtx) = (u16_at(hhea, 34)?.max(1) as usize, face.table(b"hmtx")?);
        let (mut glyphs, mut widths) = ([0; 256], [0.0; 256]);
        for b in 32..=255u8 {
            let glyph = face.glyph_of(letters::decode(b)).unwrap_or(0);
            glyphs[b as usize] = glyph;
            widths[b as usize] = u16_at(hmtx, (glyph as usize).min(wide - 1) * 4)? as f32 * 1000.0 / units;
        }
        // A font without plain letters is of no use here.
        if glyphs[b'a' as usize] == 0 {
            return None;
        }
        (face.glyphs, face.widths) = (glyphs, widths);
        (face.ascent, face.descent, face.capitals, face.bounds, face.slant) = (ascent, descent, capitals, bounds, slant);
        face.long_offsets = long_offsets;
        Some(face)
    }

    pub fn table(&self, tag: &[u8; 4]) -> Option<&[u8]> {
        let (_, range) = self.tables.iter().find(|(t, _)| t == tag)?;
        self.data.get(range.clone())
    }

    /// The drawing of a character: the map is a list of runs of characters,
    /// each with the distance to its drawings or a list of them.
    fn glyph_of(&self, ch: char) -> Option<u16> {
        let cmap = self.table(b"cmap")?;
        let map = cmap.get(unicode_map(cmap)?..)?;
        if u16_at(map, 0)? != 4 {
            return None;
        }
        let code = u16::try_from(ch as u32).ok()?;
        let runs = u16_at(map, 6)? as usize / 2;
        let run = (0..runs).find(|i| u16_at(map, 14 + i * 2).is_some_and(|end| end >= code))?;
        let field = |n: usize| u16_at(map, 16 + (runs * n + run) * 2);
        let (start, distance, list) = (field(1)?, field(2)?, field(3)?);
        if code < start {
            return None;
        }
        let glyph = if list == 0 {
            code.wrapping_add(distance)
        } else {
            let at = 16 + (runs * 3 + run) * 2 + list as usize + (code - start) as usize * 2;
            match u16_at(map, at)? {
                0 => 0,
                g => g.wrapping_add(distance),
            }
        };
        Some(glyph).filter(|g| *g != 0)
    }

    /// How the font draws something, as its file says it. `None` for a space.
    pub fn outline(&self, glyph: u16) -> Option<&[u8]> {
        let (loca, i) = (self.table(b"loca")?, glyph as usize);
        let at = |i: usize| {
            if self.long_offsets {
                u32_at(loca, i * 4).map(|v| v as usize)
            } else {
                u16_at(loca, i * 2).map(|v| v as usize * 2)
            }
        };
        self.table(b"glyf")?.get(at(i)?..at(i + 1)?).filter(|o| !o.is_empty())
    }
}
