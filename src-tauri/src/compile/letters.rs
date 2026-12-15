//! The letters that a PDF of ours can write: the ones of Windows-1252, one
//! byte for each. It covers the languages of Western Europe, with curly
//! quotes and dashes; any other is written as "?".

/// The letters between 0x80 and 0x9F; the rest have the number of Unicode.
const MIDDLE: [char; 32] = [
    '\u{20AC}', '?', '\u{201A}', '\u{0192}', '\u{201E}', '\u{2026}', '\u{2020}', '\u{2021}', '\u{02C6}', '\u{2030}',
    '\u{0160}', '\u{2039}', '\u{0152}', '?', '\u{017D}', '?', '?', '\u{2018}', '\u{2019}', '\u{201C}', '\u{201D}',
    '\u{2022}', '\u{2013}', '\u{2014}', '\u{02DC}', '\u{2122}', '\u{0161}', '\u{203A}', '\u{0153}', '?', '\u{017E}',
    '\u{0178}',
];

pub fn encode_char(ch: char) -> u8 {
    match ch as u32 {
        c @ (0x20..=0x7E | 0xA0..=0xFF) => c as u8,
        0x09 => b' ',
        _ => MIDDLE.iter().position(|m| *m == ch).map_or(b'?', |i| 0x80 + i as u8),
    }
}

pub fn encode(text: &str) -> Vec<u8> {
    text.chars().filter(|c| *c != '\n' && *c != '\r').map(encode_char).collect()
}

pub fn decode(b: u8) -> char {
    match b {
        0x80..=0x9F => MIDDLE[(b - 0x80) as usize],
        _ => b as char,
    }
}

pub fn decode_all(bytes: &[u8]) -> String {
    bytes.iter().map(|b| decode(*b)).collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn letters_go_and_come_back() {
        let text = "¿Dónde? —“Aquí”, dijo… Œuvre, 5 €";
        assert_eq!(decode_all(&encode(text)), text);
        assert_eq!(encode("日\n本"), b"??");
    }
}
