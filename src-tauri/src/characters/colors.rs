//! A colour for each character, and for each place. The palette is ordered so
//! that consecutive ones get colours that are easy to tell apart, also as the
//! faint wash drawn behind a name in the text.

pub const PALETTE: [&str; 12] = [
    "#c2475a", // crimson
    "#3c7cc0", // blue
    "#c9981f", // ochre
    "#3f8f6b", // green
    "#8e6fbf", // violet
    "#c7773b", // orange
    "#2f9aa0", // teal
    "#c060a1", // magenta
    "#7d9440", // olive
    "#5a62c4", // indigo
    "#a0694a", // brown
    "#5f8aa6", // steel
];

pub fn is_hex(s: &str) -> bool {
    s.strip_prefix('#')
        .is_some_and(|h| h.len() == 6 && h.chars().all(|c| c.is_ascii_hexdigit()))
}

/// A colour for each one, in the same order, from the ones chosen so far
/// (empty where there is none). Chosen colours stay; the others take, one by
/// one, the palette colour used least so far.
pub fn assign<'a>(chosen: impl IntoIterator<Item = &'a str>) -> Vec<String> {
    let chosen: Vec<Option<String>> =
        chosen.into_iter().map(|c| is_hex(c).then(|| c.to_lowercase())).collect();
    let mut used = [0usize; PALETTE.len()];
    for color in chosen.iter().flatten() {
        if let Some(i) = PALETTE.iter().position(|p| p == color) {
            used[i] += 1;
        }
    }
    chosen
        .into_iter()
        .map(|c| {
            c.unwrap_or_else(|| {
                let i = (0..PALETTE.len()).min_by_key(|&i| used[i]).unwrap_or(0);
                used[i] += 1;
                PALETTE[i].to_string()
            })
        })
        .collect()
}
