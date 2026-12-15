//! The fonts installed on the computer, so that a PDF carries the letters of
//! the book instead of relying on the ones of whoever opens it. Printers ask
//! for it.
//!
//! - `face`: reads one TrueType font: its names, its widths, its drawings.
//! - `subset`: the part of a font that a text uses, as a smaller font.
//!
//! Only fonts whose letters are TrueType drawings and whose licence lets them
//! travel in a document are listed.

mod face;
mod subset;

pub use face::Face;
pub use subset::subset;

use std::collections::{BTreeMap, HashMap};
use std::path::{Path, PathBuf};
use std::sync::{Arc, OnceLock};

use parking_lot::Mutex;

/// Where a font is: its file, and its place in it (a collection has several).
#[derive(Debug, Clone, PartialEq, Eq, Hash)]
struct Source {
    path: PathBuf,
    at: usize,
}

/// Regular, bold, italic and bold italic.
type Sources = [Option<Source>; 4];

struct Family {
    name: String,
    sources: Sources,
}

/// The families, by their name in lower case.
fn families() -> &'static BTreeMap<String, Family> {
    static FAMILIES: OnceLock<BTreeMap<String, Family>> = OnceLock::new();
    FAMILIES.get_or_init(|| {
        let mut out: BTreeMap<String, Family> = BTreeMap::new();
        let mut files = Vec::new();
        for folder in folders() {
            list(&folder, 0, &mut files);
        }
        for path in files {
            for found in face::describe(&path).unwrap_or_default() {
                let family = out
                    .entry(found.family.to_lowercase())
                    .or_insert_with(|| Family { name: found.family.clone(), sources: Sources::default() });
                family.sources[found.style].get_or_insert(Source { path: path.clone(), at: found.at });
            }
        }
        // A family without its regular letters is not for a whole text.
        out.retain(|_, f| f.sources[0].is_some());
        out
    })
}

fn folders() -> Vec<PathBuf> {
    let mut out = Vec::new();
    if cfg!(windows) {
        let windows = std::env::var_os("WINDIR").unwrap_or_else(|| "C:\\Windows".into());
        out.push(Path::new(&windows).join("Fonts"));
        out.extend(dirs::data_local_dir().map(|d| d.join("Microsoft\\Windows\\Fonts")));
    } else {
        out.extend(["/System/Library/Fonts", "/Library/Fonts", "/usr/share/fonts", "/usr/local/share/fonts"].map(PathBuf::from));
        out.extend(dirs::font_dir());
        out.extend(dirs::home_dir().map(|d| d.join(".fonts")));
    }
    out
}

fn list(folder: &Path, depth: usize, out: &mut Vec<PathBuf>) {
    let Ok(entries) = std::fs::read_dir(folder) else { return };
    let mut here: Vec<PathBuf> = entries.flatten().map(|e| e.path()).collect();
    here.sort();
    for path in here {
        if path.is_dir() {
            if depth < 4 {
                list(&path, depth + 1, out);
            }
        } else if path.extension().is_some_and(|e| e.eq_ignore_ascii_case("ttf") || e.eq_ignore_ascii_case("ttc")) {
            out.push(path);
        }
    }
}

/// The names of the families, in order.
pub fn names() -> Vec<String> {
    families().values().map(|f| f.name.clone()).collect()
}

/// The name that a family has here, or the one of another with the same
/// widths: the fonts every PDF reader knows have twins on each system.
pub fn find(family: &str) -> Option<&'static str> {
    let all = families();
    let wanted = family.trim().to_lowercase();
    let twins: &[&str] = match wanted.as_str() {
        "courier" | "courier new" => &["courier new", "liberation mono"],
        "times" | "times roman" | "times new roman" => &["times new roman", "liberation serif"],
        "helvetica" | "arial" => &["arial", "liberation sans"],
        _ => &[],
    };
    std::iter::once(wanted.as_str()).chain(twins.iter().copied()).find_map(|n| all.get(n)).map(|f| f.name.as_str())
}

/// The letters of a family in a style (0 regular, 1 bold, 2 italic, 3 both).
/// A family that lacks one gives the nearest it has; the style that it really
/// is comes with it.
pub fn load(family: &str, style: usize) -> Option<(Arc<Face>, usize)> {
    static FACES: Mutex<Option<HashMap<Source, Option<Arc<Face>>>>> = Mutex::new(None);
    let sources = &families().get(&family.to_lowercase())?.sources;
    let nearest: &[usize] = match style {
        3 => &[3, 1, 2, 0],
        2 => &[2, 0],
        1 => &[1, 0],
        _ => &[0],
    };
    nearest.iter().find_map(|&s| {
        let source = sources[s].as_ref()?;
        let face = FACES
            .lock()
            .get_or_insert_with(HashMap::new)
            .entry(source.clone())
            .or_insert_with(|| Face::read(&source.path, source.at).map(Arc::new))
            .clone()?;
        Some((face, s))
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_twins_of_the_usual_fonts_are_found() {
        // A computer without any font has nothing to check.
        let Some(name) = find("Helvetica") else { return };
        let (face, style) = load(name, 0).unwrap();
        assert_eq!(style, 0);
        // The same width as in the tables of every PDF reader.
        assert!((face.widths[b'm' as usize] - 833.0).abs() < 2.0, "{}", face.widths[b'm' as usize]);
        assert!(names().iter().any(|n| n == name));
    }

    #[test]
    fn a_part_of_a_font_is_a_font() {
        let Some(name) = find("Times New Roman") else { return };
        let (face, _) = load(name, 0).unwrap();
        let mut used = [false; 256];
        for b in b"Hola, ni\xF1o. \xC1rbol" {
            used[*b as usize] = true;
        }
        let part = subset(&face, &used);
        let again = Face::parse(part.clone(), 0).unwrap();
        for (b, &used) in used.iter().enumerate() {
            if used {
                assert_eq!(again.widths[b], face.widths[b], "{b}");
                // They are padded to whole words.
                let whole = face.outline(face.glyphs[b]).unwrap_or(&[]);
                assert!(again.outline(again.glyphs[b]).unwrap_or(&[]).starts_with(whole), "{b}");
            }
        }
        assert!(part.len() < 60_000, "{}", part.len());
    }
}
