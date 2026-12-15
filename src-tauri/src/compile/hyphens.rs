//! Where a word can be cut at the end of a line.
//!
//! Spanish is cut by its syllables, which follow a few rules. Any other
//! language needs a dictionary of patterns, so there a word is only cut after
//! a hyphen of its own.

/// A place to cut: the letters before it, and whether a hyphen has to be
/// added there.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Cut {
    pub at: usize,
    pub hyphen: bool,
}

/// Letters that stay at the end of the line, and the ones that go down.
const BEFORE: usize = 2;
const AFTER: usize = 3;

/// The cuts of a word, which may have quotes or dashes around it.
pub fn cuts(word: &[char], by_syllables: bool) -> Vec<Cut> {
    let mut found = Vec::new();
    let mut at = 0;
    while at < word.len() {
        if !word[at].is_alphabetic() {
            at += 1;
            continue;
        }
        let end = at + word[at..].iter().take_while(|c| c.is_alphabetic()).count();
        let letters = &word[at..end];
        // Initials are never cut.
        if by_syllables && letters.iter().any(|c| c.is_lowercase()) {
            found.extend(spanish(letters).into_iter().map(|cut| Cut { at: at + cut, hyphen: true }));
        }
        if end - at >= BEFORE && word.get(end) == Some(&'-') && word[end + 1..].iter().take_while(|c| c.is_alphabetic()).count() >= AFTER {
            found.push(Cut { at: end + 1, hyphen: false });
        }
        at = end;
    }
    found
}

fn spanish(word: &[char]) -> Vec<usize> {
    let word: Vec<char> = word.iter().flat_map(|c| c.to_lowercase()).collect();
    let vowels: Vec<usize> = (0..word.len()).filter(|i| vowel(&word, *i)).collect();
    vowels
        .windows(2)
        .filter_map(|pair| {
            let (first, next) = (pair[0] + 1, pair[1]);
            match word[first..next] {
                // Two vowels stay together, whether they are one syllable or not.
                [] => None,
                [_] => Some(first),
                // It is one syllable in America and two in Spain.
                ['t', 'l'] => None,
                // "Sub" keeps its sound before an r: sub-rayar.
                ['b', 'r'] if first == 2 && word[0] == 's' && word[1] == 'u' => Some(first + 1),
                [a, b] => Some(if joined(a, b) { first } else { first + 1 }),
                [.., a, b] => Some(if joined(a, b) { next - 2 } else { next - 1 }),
            }
        })
        .filter(|cut| *cut >= BEFORE && word.len() - cut >= AFTER)
        .collect()
}

fn vowel(word: &[char], i: usize) -> bool {
    match word[i] {
        'a' | 'e' | 'i' | 'o' | 'u' | 'á' | 'é' | 'í' | 'ó' | 'ú' | 'ü' => true,
        // In "rey" and "muy", not in "mayo".
        'y' => word.get(i + 1).is_none_or(|c| !matches!(c, 'a' | 'e' | 'i' | 'o' | 'u' | 'á' | 'é' | 'í' | 'ó' | 'ú')),
        _ => false,
    }
}

/// Two consonants that begin a syllable together.
fn joined(a: char, b: char) -> bool {
    match b {
        'r' => matches!(a, 'b' | 'c' | 'd' | 'f' | 'g' | 'k' | 'p' | 't' | 'r'),
        'l' => matches!(a, 'b' | 'c' | 'f' | 'g' | 'k' | 'p' | 'l'),
        'h' => a == 'c',
        _ => false,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn cut(word: &str) -> String {
        let letters: Vec<char> = word.chars().collect();
        let cuts = cuts(&letters, true);
        let mut out = String::new();
        for (i, c) in letters.iter().enumerate() {
            if let Some(cut) = cuts.iter().find(|c| c.at == i) {
                out.push_str(if cut.hyphen { "|" } else { "/" });
            }
            out.push(*c);
        }
        out
    }

    #[test]
    fn spanish_words_are_cut_by_their_syllables() {
        for word in [
            "ven|tana", "tor|menta", "pre|gun|taba", "cons|tante", "abs|tracto", "hom|bre", "ca|lle|jón", "ca|rre|tera",
            "mu|cha|cha", "ac|ción", "obs|tá|culo", "dig|ni|dad", "sub|ra|yar", "su|blime", "in|hu|mano", "ma|yo|res",
            "poe|sía", "pin|güino", "atlán|tico", "exa|men", "pers|pi|caz",
        ] {
            assert_eq!(cut(&word.replace('|', "")), word);
        }
    }

    #[test]
    fn short_words_and_initials_stay_whole() {
        for word in ["casa", "ella", "UNESCO", "1914-1918", "idea", "rey"] {
            assert_eq!(cut(word), word);
        }
    }

    #[test]
    fn signs_around_a_word_do_not_matter() {
        assert_eq!(cut("—¿Volverás?"), "—¿Vol|ve|rás?");
        assert_eq!(cut("franco-español"), "franco-/es|pa|ñol");
        let plain: Vec<char> = "franco-español".chars().collect();
        assert_eq!(cuts(&plain, false), [Cut { at: 7, hyphen: false }]);
    }
}
