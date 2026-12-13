//! Which names stand for which character, and finding them in a text.
//!
//! A character is found by its full name and by its other names. Until the
//! user edits them, a longer name suggests some: "Elena Ruiz" is also "Elena",
//! "Don Ignacio Vega" is also "Ignacio Vega" and "Ignacio".
//!
//! Names match whole words only. The text may use more capitals than the
//! name but not fewer: "Rosa" is found in "Rosa" and "ROSA", not in "rosa";
//! "el Rey" is found in "El Rey".
//!
//! The editor draws the same matches while typing (see
//! `src/features/Editor/CharacterMarks.ts`); keep the two in step.

use std::collections::{HashMap, HashSet};

use regex::Regex;

use crate::project::document::Document;

/// Words that come before a name without being part of it. Compared in
/// lower case, without a final dot.
const TITLES: &[&str] = &[
    // Spanish
    "don", "doña", "sr", "sra", "srta", "señor", "señora", "señorita", "dr", "dra", "doctor", "doctora", "rey",
    "reina", "príncipe", "princesa", "duque", "duquesa", "conde", "condesa", "marqués", "marquesa", "barón",
    "baronesa", "capitán", "capitana", "comandante", "coronel", "general", "teniente", "sargento", "inspector",
    "inspectora", "padre", "madre", "fray", "sor", "san", "santa", "tío", "tía", "abuelo", "abuela", "profesor",
    "profesora",
    // English
    "mr", "mrs", "ms", "miss", "sir", "lord", "lady", "king", "queen", "prince", "princess", "duke", "duchess",
    "count", "countess", "baron", "baroness", "captain", "commander", "colonel", "lieutenant", "sergeant",
    "detective", "father", "mother", "saint", "st", "uncle", "aunt", "professor", "prof",
];

const ARTICLES: &[&str] = &["el", "la", "los", "las", "the"];

/// One space between words, none around them.
pub fn tidy(name: &str) -> String {
    name.split_whitespace().collect::<Vec<_>>().join(" ")
}

fn key(name: &str) -> String {
    tidy(name).to_lowercase()
}

/// Trim, drop empty ones and repetitions (also of the name itself).
pub fn clean_aliases(name: &str, aliases: &[String]) -> Vec<String> {
    let mut seen = HashSet::from([key(name)]);
    aliases
        .iter()
        .map(|a| tidy(a))
        .filter(|a| !a.is_empty() && seen.insert(key(a)))
        .collect()
}

/// The shorter forms a name suggests: without its title, and the first name.
fn suggested_aliases(name: &str) -> Vec<String> {
    let words: Vec<&str> = name.split_whitespace().collect();
    let bare = |w: &str| w.trim_end_matches('.').to_lowercase();
    let article = words.first().is_some_and(|w| ARTICLES.contains(&bare(w).as_str()));
    let start = words
        .iter()
        .take_while(|w| {
            let w = bare(w);
            ARTICLES.contains(&w.as_str()) || TITLES.contains(&w.as_str())
        })
        .count();
    let rest = &words[start..];
    let proper = |w: &&str| w.chars().next().is_some_and(char::is_uppercase) && w.chars().count() > 1;
    let Some(first) = rest.first().filter(|w| proper(w)) else {
        return Vec::new();
    };
    // "The Red Queen" is not "Red"; "The Shadow" is "Shadow".
    if words.len() < 2 || (article && rest.len() > 1) {
        return Vec::new();
    }
    let mut out = vec![first.to_string()];
    if start > 0 && rest.len() > 1 {
        out.insert(0, rest.join(" "));
    }
    out
}

/// The other names of a character: the user's, or the suggested ones.
pub fn aliases_of(d: &Document) -> Vec<String> {
    match d.character.as_ref().and_then(|c| c.aliases.as_ref()) {
        Some(list) => clean_aliases(&d.title, list),
        None => suggested_aliases(&d.title),
    }
}

/// Names that count for each sheet, in the same order. Every name belongs to
/// one character only: full names come first, then the names the user wrote,
/// the older character winning. A suggested name two characters could claim
/// ("Elena Ruiz" and "Elena Gómez") is given to neither.
pub fn claim(sheets: &[&Document]) -> Vec<Vec<String>> {
    let mut owned: Vec<Vec<String>> = vec![Vec::new(); sheets.len()];
    let mut taken: HashSet<String> = HashSet::new();

    for (i, d) in sheets.iter().enumerate() {
        let name = tidy(&d.title);
        if !name.is_empty() && taken.insert(key(&name)) {
            owned[i].push(name);
        }
    }

    let user_wrote = |d: &Document| d.character.as_ref().is_some_and(|c| c.aliases.is_some());
    for (i, d) in sheets.iter().enumerate().filter(|(_, d)| user_wrote(d)) {
        for alias in aliases_of(d) {
            if taken.insert(key(&alias)) {
                owned[i].push(alias);
            }
        }
    }

    let suggested: Vec<(usize, String)> = sheets
        .iter()
        .enumerate()
        .filter(|(_, d)| !user_wrote(d))
        .flat_map(|(i, d)| aliases_of(d).into_iter().map(move |a| (i, a)))
        .collect();
    let mut claims: HashMap<String, usize> = HashMap::new();
    for (_, alias) in &suggested {
        *claims.entry(key(alias)).or_default() += 1;
    }
    for (i, alias) in suggested {
        let k = key(&alias);
        if claims[&k] == 1 && !taken.contains(&k) {
            owned[i].push(alias);
        }
    }
    owned
}

/// Finds every character's names in one pass over a text.
pub struct Finder {
    re: Regex,
    /// Lower-case name → index of its character.
    owner: HashMap<String, usize>,
}

impl Finder {
    /// `names` holds the names of each character. None when there are none.
    pub fn new(names: &[Vec<String>]) -> Option<Self> {
        let mut owner = HashMap::new();
        let mut all: Vec<&String> = Vec::new();
        for (i, list) in names.iter().enumerate() {
            for name in list {
                owner.insert(key(name), i);
                all.push(name);
            }
        }
        if all.is_empty() {
            return None;
        }
        // Longest first, so "Elena Ruiz" counts once and not as "Elena".
        all.sort_by_key(|n| std::cmp::Reverse(n.chars().count()));
        let any = all.iter().map(|n| pattern(n)).collect::<Vec<_>>().join("|");
        match Regex::new(&format!(r"\b{{start-half}}(?:{any})\b{{end-half}}")) {
            Ok(re) => Some(Self { re, owner }),
            Err(e) => {
                log::warn!("Could not search for character names: {e}");
                None
            }
        }
    }

    /// Times each character (by index) is named in `text`.
    pub fn count(&self, text: &str) -> HashMap<usize, u32> {
        let mut out = HashMap::new();
        for m in self.re.find_iter(text) {
            if let Some(i) = self.owner.get(&key(m.as_str())) {
                *out.entry(*i).or_default() += 1;
            }
        }
        out
    }
}

/// Lower-case letters also match their capital; spaces match any run of
/// spaces within the line.
fn pattern(name: &str) -> String {
    let mut out = String::new();
    for c in name.chars() {
        if c == ' ' {
            out.push_str(r"[ \t\u{a0}]+");
            continue;
        }
        let mut upper = c.to_uppercase();
        match (upper.next(), upper.next()) {
            (Some(u), None) if c.is_lowercase() && u != c => {
                out.push_str(&format!("[{c}{u}]"));
            }
            _ => out.push_str(&regex::escape(&c.to_string())),
        }
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    fn count(names: &[&str], text: &str) -> u32 {
        let list = vec![names.iter().map(|n| n.to_string()).collect::<Vec<_>>()];
        Finder::new(&list).unwrap().count(text).values().sum()
    }

    #[test]
    fn whole_words_with_accents() {
        assert_eq!(count(&["Ana"], "Ana vio a Anabel. ¡Ana! «Ana», dijo Mariana."), 3);
        assert_eq!(count(&["Íñigo"], "Íñigo, ÍÑIGO e Íñigos."), 2);
        assert_eq!(count(&["Elena"], "Elena's coat, Elena—"), 2);
        assert_eq!(count(&["Sr. K."], "Vino el Sr. K. y el Sr. Kant."), 1);
    }

    #[test]
    fn text_may_have_more_capitals_never_fewer() {
        assert_eq!(count(&["Rosa"], "Rosa cortó una rosa. ROSA."), 2);
        assert_eq!(count(&["el Rey"], "El Rey habló. Viva el Rey. el rey"), 2);
    }

    #[test]
    fn longest_name_counts_once() {
        assert_eq!(count(&["Elena", "Elena Ruiz"], "Elena Ruiz entró. Elena  Ruiz salió. Elena Ruizón no."), 3);
        // A name never runs from one paragraph into the next.
        assert_eq!(count(&["Elena Ruiz"], "Elena\nRuiz"), 0);
    }

    #[test]
    fn suggests_shorter_names() {
        let s = |n: &str| suggested_aliases(n).join("|");
        assert_eq!(s("Elena Ruiz"), "Elena");
        assert_eq!(s("Don Quijote"), "Quijote");
        assert_eq!(s("Don Ignacio Vega"), "Ignacio Vega|Ignacio");
        assert_eq!(s("Dr. John Watson"), "John Watson|John");
        assert_eq!(s("La Sombra"), "Sombra");
        for none in ["The Red Queen", "Elena", "la niña", "Don", ""] {
            assert_eq!(s(none), "");
        }
    }
}
