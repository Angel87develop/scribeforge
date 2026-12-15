//! Reads the operators of a page of ours back into lines of text and shapes.
//! Only understands what the writer and the drawings use.

use super::fonts::COUNT;
use super::pager::Page;

/// A line of text. `x` and `y` are where its letters rest, from the bottom
/// left of the page.
#[derive(Debug, Default, PartialEq)]
pub struct Line {
    pub x: f32,
    pub y: f32,
    pub size: f32,
    /// What each space has besides its width.
    pub spread: f32,
    pub runs: Vec<Run>,
}

#[derive(Debug, PartialEq)]
pub struct Run {
    /// 1 is /F1.
    pub font: usize,
    pub bytes: Vec<u8>,
}

/// A path, in SVG commands with the axis going down from the top of the page.
#[derive(Debug, Default, Clone, PartialEq)]
pub struct Shape {
    pub path: String,
    /// From 0, black, to 1. A shape is filled or is a line.
    pub grey: f32,
    /// The width of the line.
    pub line: Option<f32>,
    pub round: bool,
    pub even_odd: bool,
    /// It is only seen inside of this other path.
    pub clip: Option<String>,
}

#[derive(Clone, Default)]
struct State {
    fill: f32,
    stroke: f32,
    width: f32,
    round: bool,
    clip: Option<String>,
}

enum Token<'a> {
    Number(f32),
    Text(Vec<u8>),
    Name(&'a str),
}

pub fn read(ops: &[u8], page_h: f32) -> (Vec<Line>, Vec<Shape>) {
    let (mut lines, mut shapes) = (Vec::new(), Vec::new());
    let (mut state, mut saved) = (State { width: 1.0, ..State::default() }, Vec::new());
    let (mut path, mut clipping) = (String::new(), false);
    let mut line = Line::default();
    let (mut font, mut spread) = (1, 0.0);

    let mut numbers: Vec<f32> = Vec::new();
    let mut text = Vec::new();
    let mut at = 0;
    while let Some(token) = next(ops, &mut at) {
        let word = match token {
            Token::Number(n) => {
                numbers.push(n);
                continue;
            }
            Token::Text(t) => {
                text = t;
                continue;
            }
            Token::Name(name) => name,
        };
        if let Some(n) = word.strip_prefix("/F") {
            font = n.parse().unwrap_or(1);
            continue;
        }
        let n = |i: usize| numbers.get(i).copied().unwrap_or(0.0);
        let point = |i: usize| format!("{} {}", tidy(n(i)), tidy(page_h - n(i + 1)));
        match word {
            "BT" => line = Line::default(),
            "Td" => (line.x, line.y) = (n(0), n(1)),
            "Tf" => line.size = n(0),
            "Tw" => spread = n(0),
            "Tj" => {
                if line.runs.is_empty() {
                    line.spread = spread;
                }
                line.runs.push(Run { font, bytes: std::mem::take(&mut text) });
            }
            "ET" => {
                if line.runs.iter().any(|r| !r.bytes.is_empty()) {
                    lines.push(std::mem::take(&mut line));
                }
            }
            "q" => saved.push(state.clone()),
            "Q" => state = saved.pop().unwrap_or_default(),
            "g" => state.fill = n(0),
            "G" => state.stroke = n(0),
            "w" => state.width = n(0),
            "J" | "j" => state.round = n(0) == 1.0,
            "m" => path.push_str(&format!("M{}", point(0))),
            "l" => path.push_str(&format!("L{}", point(0))),
            "c" => path.push_str(&format!("C{} {} {}", point(0), point(2), point(4))),
            "h" => path.push('Z'),
            "re" => path.push_str(&format!(
                "M{} {}h{}v{}h{}Z",
                tidy(n(0)),
                tidy(page_h - n(1)),
                tidy(n(2)),
                tidy(-n(3)),
                tidy(-n(2))
            )),
            "W" => clipping = true,
            "n" | "f" | "f*" | "S" => {
                let drawn = std::mem::take(&mut path);
                if std::mem::take(&mut clipping) {
                    state.clip = Some(drawn.clone());
                }
                if word != "n" {
                    shapes.push(Shape {
                        path: drawn,
                        grey: if word == "S" { state.stroke } else { state.fill },
                        line: (word == "S").then_some(state.width),
                        round: state.round,
                        even_odd: word == "f*",
                        clip: state.clip.clone(),
                    });
                }
            }
            _ => debug_assert!(false, "unexpected operator: {word}"),
        }
        numbers.clear();
    }
    (lines, shapes)
}

/// Two decimals are enough to print.
pub fn tidy(v: f32) -> f32 {
    (v * 100.0).round() / 100.0
}

fn next<'a>(ops: &'a [u8], at: &mut usize) -> Option<Token<'a>> {
    while ops.get(*at)?.is_ascii_whitespace() {
        *at += 1;
    }
    if ops[*at] == b'(' {
        let mut text = Vec::new();
        *at += 1;
        loop {
            match *ops.get(*at)? {
                b')' => break,
                b'\\' => {
                    *at += 1;
                    text.push(*ops.get(*at)?);
                }
                b => text.push(b),
            }
            *at += 1;
        }
        *at += 1;
        return Some(Token::Text(text));
    }
    let from = *at;
    while ops.get(*at).is_some_and(|b| !b.is_ascii_whitespace() && *b != b'(') {
        *at += 1;
    }
    let word = std::str::from_utf8(&ops[from..*at]).ok()?;
    Some(word.parse().map_or(Token::Name(word), Token::Number))
}

/// The letters of each font that the pages use, by their byte.
pub fn letters_used(pages: &[Page]) -> [[bool; 256]; COUNT] {
    let mut used = [[false; 256]; COUNT];
    for page in pages {
        for run in read(&page.ops, 0.0).0.into_iter().flat_map(|l| l.runs) {
            for b in run.bytes {
                used[run.font - 1][b as usize] = true;
            }
        }
    }
    used
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn text_and_shapes_come_back() {
        let ops = b"BT 72.00 700.00 Td 1.500 Tw /F1 11.00 Tf (a \\(b\\)) Tj /F3 11.00 Tf (c) Tj 0 Tw ET\n\
            q\n0.6 w 0.75 G 10.00 20.00 m 30.00 20.00 l S\nq 0.00 0.00 m 5.00 0.00 l h W n 0 g 1.00 2.00 3.00 4.00 re f Q\nQ\n";
        let (lines, shapes) = read(ops, 100.0);
        assert_eq!(
            lines,
            [Line {
                x: 72.0,
                y: 700.0,
                size: 11.0,
                spread: 1.5,
                runs: vec![Run { font: 1, bytes: b"a (b)".to_vec() }, Run { font: 3, bytes: b"c".to_vec() }],
            }]
        );
        assert_eq!(shapes[0].path, "M10 80L30 80");
        assert_eq!((shapes[0].grey, shapes[0].line, &shapes[0].clip), (0.75, Some(0.6), &None));
        assert_eq!(shapes[1].path, "M1 98h3v-4h-3Z");
        assert_eq!((shapes[1].grey, shapes[1].line), (0.0, None));
        assert_eq!(shapes[1].clip.as_deref(), Some("M0 100L5 100Z"));
    }
}
