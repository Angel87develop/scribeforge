//! The part of a font that a text uses, as a font of its own: what goes in a
//! PDF instead of the whole file.

use std::collections::BTreeSet;

use super::face::{i16_at, u16_at, Face};
use crate::compile::letters;

/// Tables that go as they are: they say how to draw small letters well.
const AS_THEY_ARE: [&[u8; 4]; 3] = [b"cvt ", b"fpgm", b"prep"];

/// `used` marks the bytes of the text (see `letters`).
pub fn subset(face: &Face, used: &[bool; 256]) -> Vec<u8> {
    let mut glyphs: BTreeSet<u16> = BTreeSet::from([0]);
    glyphs.extend(used.iter().zip(face.glyphs).filter(|(u, _)| **u).map(|(_, g)| g));
    let mut pending: Vec<u16> = glyphs.iter().copied().collect();
    while let Some(g) = pending.pop() {
        for part in parts(face.outline(g)) {
            if glyphs.insert(part) {
                pending.push(part);
            }
        }
    }
    // The drawings keep their numbers: the ones in between are empty.
    let count = glyphs.last().copied().unwrap_or(0) as usize + 1;

    let (mut glyf, mut loca) = (Vec::new(), Vec::new());
    for g in 0..count {
        loca.extend_from_slice(&(glyf.len() as u32).to_be_bytes());
        if glyphs.contains(&(g as u16)) {
            glyf.extend_from_slice(face.outline(g as u16).unwrap_or(&[]));
            glyf.resize(glyf.len().next_multiple_of(4), 0);
        }
    }
    loca.extend_from_slice(&(glyf.len() as u32).to_be_bytes());

    let copy = |tag: &[u8; 4]| face.table(tag).unwrap_or(&[]).to_vec();
    let (mut head, mut hhea, mut maxp, mut hmtx) = (copy(b"head"), copy(b"hhea"), copy(b"maxp"), copy(b"hmtx"));
    let wide = u16_at(&hhea, 34).map_or(0, usize::from).min(count);
    // The widths: the drawings after the last one share it.
    let all = u16_at(&hhea, 34).map_or(0, usize::from);
    hmtx.truncate(if all > count { count * 4 } else { all * 4 + (count - all) * 2 });
    put(&mut hhea, 34, &(wide as u16).to_be_bytes());
    put(&mut maxp, 4, &(count as u16).to_be_bytes());
    put(&mut head, 8, &[0; 4]);
    put(&mut head, 50, &1u16.to_be_bytes());

    let mut tables: Vec<(&[u8; 4], Vec<u8>)> = vec![
        (b"cmap", cmap(face, used)),
        (b"glyf", glyf),
        (b"head", head),
        (b"hhea", hhea),
        (b"hmtx", hmtx),
        (b"loca", loca),
        (b"maxp", maxp),
    ];
    tables.extend(AS_THEY_ARE.iter().filter_map(|tag| Some((*tag, face.table(tag)?.to_vec()))));
    tables.sort_by_key(|(tag, _)| **tag);
    write(&tables)
}

/// The drawings that another one is made of (a letter and its accent).
fn parts(outline: Option<&[u8]>) -> Vec<u16> {
    let Some(o) = outline else { return Vec::new() };
    let mut out = Vec::new();
    if !i16_at(o, 0).is_some_and(|contours| contours < 0) {
        return out;
    }
    let mut at = 10;
    while let (Some(marks), Some(glyph)) = (u16_at(o, at), u16_at(o, at + 2)) {
        out.push(glyph);
        at += 4 + if marks & 1 != 0 { 4 } else { 2 };
        at += match marks {
            m if m & 0x08 != 0 => 2,
            m if m & 0x40 != 0 => 4,
            m if m & 0x80 != 0 => 8,
            _ => 0,
        };
        if marks & 0x20 == 0 {
            break;
        }
    }
    out
}

fn put(table: &mut [u8], at: usize, bytes: &[u8]) {
    if let Some(place) = table.get_mut(at..at + bytes.len()) {
        place.copy_from_slice(bytes);
    }
}

/// The map from the characters used to their drawings, one run for each.
fn cmap(face: &Face, used: &[bool; 256]) -> Vec<u8> {
    let mut runs: Vec<(u16, u16)> = (32..=255u8)
        .filter(|b| used[*b as usize] && face.glyphs[*b as usize] != 0)
        .map(|b| (letters::decode(b) as u16, face.glyphs[b as usize]))
        .collect();
    runs.sort_unstable();
    runs.dedup_by_key(|r| r.0);
    let n = runs.len() as u16 + 1;
    let fit = 1u16 << (15 - n.leading_zeros());
    let mut out: Vec<u16> = vec![0, 1, 3, 1, 0, 12];
    out.extend([4, 16 + n * 8, 0, n * 2, fit * 2, fit.trailing_zeros() as u16, (n - fit) * 2]);
    out.extend(runs.iter().map(|r| r.0).chain([0xFFFF, 0]));
    out.extend(runs.iter().map(|r| r.0).chain([0xFFFF]));
    out.extend(runs.iter().map(|r| r.1.wrapping_sub(r.0)).chain([1]));
    out.extend((0..n).map(|_| 0));
    out.iter().flat_map(|v| v.to_be_bytes()).collect()
}

fn sum(bytes: &[u8]) -> u32 {
    bytes.chunks(4).fold(0, |total, c| {
        let mut word = [0; 4];
        word[..c.len()].copy_from_slice(c);
        total.wrapping_add(u32::from_be_bytes(word))
    })
}

fn write(tables: &[(&[u8; 4], Vec<u8>)]) -> Vec<u8> {
    let n = tables.len() as u16;
    let fit = 1u16 << (15 - n.leading_zeros());
    let mut out = 0x0001_0000u32.to_be_bytes().to_vec();
    for v in [n, fit * 16, fit.trailing_zeros() as u16, (n - fit) * 16] {
        out.extend_from_slice(&v.to_be_bytes());
    }
    let mut at = 12 + tables.len() * 16;
    let mut head = 0;
    for (tag, data) in tables {
        out.extend_from_slice(*tag);
        for v in [sum(data), at as u32, data.len() as u32] {
            out.extend_from_slice(&v.to_be_bytes());
        }
        if *tag == b"head" {
            head = at;
        }
        at = (at + data.len()).next_multiple_of(4);
    }
    for (_, data) in tables {
        out.extend_from_slice(data);
        out.resize(out.len().next_multiple_of(4), 0);
    }
    let check = 0xB1B0_AFBAu32.wrapping_sub(sum(&out));
    put(&mut out, head + 8, &check.to_be_bytes());
    out
}
