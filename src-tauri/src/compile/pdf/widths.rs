//! The widths of the letters of the fonts that every PDF reader has, for when
//! a font cannot go in the file.

/// Times-Roman widths for ASCII 32..=126, in 1/1000 em.
pub const TIMES: [u16; 95] = [
    250, 333, 408, 500, 500, 833, 778, 180, 333, 333, 500, 564, 250, 333, 250, 278, // ' '../
    500, 500, 500, 500, 500, 500, 500, 500, 500, 500, // 0-9
    278, 278, 564, 564, 564, 444, 921, // :;<=>?@
    722, 667, 667, 722, 611, 556, 722, 722, 333, 389, 722, 611, 889, 722, 722, 556, 722, 667, 556,
    611, 722, 722, 944, 722, 722, 611, // A-Z
    333, 278, 333, 469, 500, 333, // [\]^_`
    444, 500, 444, 500, 444, 333, 500, 500, 278, 278, 500, 278, 778, 500, 500, 500, 500, 333, 389,
    278, 500, 500, 722, 500, 500, 444, // a-z
    480, 200, 480, 541, // {|}~
];

/// Helvetica widths for ASCII 32..=126, in 1/1000 em.
pub const HELVETICA: [u16; 95] = [
    278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, // ' '../
    556, 556, 556, 556, 556, 556, 556, 556, 556, 556, // 0-9
    278, 278, 584, 584, 584, 556, 1015, // :;<=>?@
    667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667,
    611, 722, 667, 944, 667, 667, 611, // A-Z
    278, 278, 278, 469, 556, 333, // [\]^_`
    556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500,
    278, 556, 500, 722, 500, 500, 500, // a-z
    334, 260, 334, 584, // {|}~
];

/// Width of a WinAnsi byte in 1/1000 em for a proportional font. Accented
/// letters use their base letter; other symbols use typical widths.
pub fn proportional(table: &[u16; 95], b: u8) -> f32 {
    let ascii = |c: u8| table[(c - 32) as usize] as f32;
    match b {
        32..=126 => ascii(b),
        0xA0 => ascii(b' '),
        0x85 | 0x97 | 0x89 => 1000.0,
        0x96 => 500.0,
        0x91 | 0x92 | 0x82 => ascii(b'\''),
        0x93 | 0x94 | 0x84 => ascii(b'"').max(444.0),
        0x95 => 350.0,
        0xA1 => ascii(b'!'),
        0xBF => ascii(b'?'),
        0xC0..=0xC5 => ascii(b'A'),
        0xC6 | 0x8C => ascii(b'A') * 1.3,
        0xC7 => ascii(b'C'),
        0xC8..=0xCB => ascii(b'E'),
        0xCC..=0xCF => ascii(b'I'),
        0xD0 => ascii(b'D'),
        0xD1 => ascii(b'N'),
        0xD2..=0xD6 | 0xD8 => ascii(b'O'),
        0xD9..=0xDC => ascii(b'U'),
        0xDD | 0x9F => ascii(b'Y'),
        0xDE => ascii(b'P'),
        0xDF => ascii(b'B'),
        0xE0..=0xE5 => ascii(b'a'),
        0xE6 | 0x9C => ascii(b'a') * 1.5,
        0xE7 => ascii(b'c'),
        0xE8..=0xEB => ascii(b'e'),
        0xEC..=0xEF => ascii(b'i'),
        0xF0 | 0xF2..=0xF6 | 0xF8 => ascii(b'o'),
        0xF1 => ascii(b'n'),
        0xF9..=0xFC => ascii(b'u'),
        0xFD | 0xFF => ascii(b'y'),
        0xFE => ascii(b'p'),
        0x8A => ascii(b'S'),
        0x9A => ascii(b's'),
        0x8E => ascii(b'Z'),
        0x9E => ascii(b'z'),
        _ => 556.0,
    }
}
