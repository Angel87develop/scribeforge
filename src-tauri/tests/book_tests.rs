//! Tests for the printed book: its pages, what part of the project is in each
//! place of them, the fonts that go in the PDF, and its design in the project.

use std::io::{Cursor, Read};

use scribeforge_lib::compile::{book_pages, compile, preset_settings, BookPages, CompileFormat, CompileRequest, CompileSettings};
use scribeforge_lib::format_profiles::builtin;
use scribeforge_lib::project::document::{Block, DocumentKind, ListItem, ParaAttrs, RichDoc, Span};
use scribeforge_lib::project::model::Project;
use scribeforge_lib::storage::{read_project_from_path, write_project_to_path};
use scribeforge_lib::templates::build_project_from_template;
use uuid::Uuid;

const WORDS: &str = "Lorem ipsum dolor sit amet, consectetur adipiscing elit. ";

/// A book of two chapters, each with one scene of `paragraphs` paragraphs.
fn project(paragraphs: usize) -> (Project, [Uuid; 2]) {
    let mut p = build_project_from_template("blank/blank", "Mi novela".into(), Some("Ana Pérez".into())).unwrap();
    let draft = p.root_id(DocumentKind::DraftRoot).unwrap();
    let scenes = ["Uno", "Dos"].map(|title| {
        let chapter = p.create_child(draft, DocumentKind::Folder, title).unwrap();
        let scene = p.create_child(chapter, DocumentKind::Document, "Escena").unwrap();
        let text = |t: &str| Block::Paragraph { attrs: ParaAttrs::default(), spans: vec![Span::new(t, vec![])] };
        let mut blocks = vec![text("")];
        blocks.extend((0..paragraphs).map(|_| text(&WORDS.repeat(6))));
        p.get_mut(scene).unwrap().content = RichDoc { blocks };
        p.get_mut(scene).unwrap().touch();
        scene
    });
    (p, scenes)
}

fn settings() -> CompileSettings {
    CompileSettings {
        facing_pages: true,
        embed_fonts: false,
        page_size: "a5".into(),
        margin: 0.5,
        margin_left: 1.0,
        language: "es".into(),
        hyphenate: false,
        ..preset_settings("ebook").unwrap()
    }
}

fn request(settings: CompileSettings) -> CompileRequest {
    CompileRequest { format: CompileFormat::Pdf, settings, include: Vec::new(), title: None, author: None }
}

fn pages(p: &Project, settings: CompileSettings) -> BookPages {
    book_pages(p, &request(settings))
}

fn text_of(book: &BookPages, page: usize) -> String {
    let lines = book.pages[page].lines.iter();
    lines.map(|l| l.runs.iter().map(|(_, t)| t.as_str()).collect::<String>()).collect::<Vec<_>>().join("\n")
}

#[test]
fn margins_change_sides_on_facing_pages() {
    let (p, _) = project(12);
    let book = pages(&p, settings());
    assert!(book.facing && book.pages.len() > 6);
    // The title page on the right, its back blank, and the text on the right.
    assert_eq!(text_of(&book, 0), "Mi novela\npor Ana Pérez");
    assert!(book.pages[1].lines.is_empty() && book.pages[1].number.is_none());
    assert!(text_of(&book, 2).starts_with("Uno\nLorem"));
    assert_eq!(book.pages[2].number, Some(1));
    // Where the lines of the middle of a page begin.
    let left = |page: usize| book.pages[page].lines[4].x;
    assert_eq!((left(2), left(3)), (72.0, 36.0));

    let single = pages(&p, CompileSettings { facing_pages: false, ..settings() });
    assert!(text_of(&single, 1).starts_with("Uno\nLorem"));
    assert_eq!(single.pages[2].lines[4].x, 72.0);
}

#[test]
fn chapters_can_begin_on_the_right() {
    let (p, scenes) = project(1);
    let begins = |book: &BookPages| book.starts.iter().filter(|s| s.chapter).map(|s| s.page).collect::<Vec<_>>();
    let book = pages(&p, settings());
    assert_eq!(begins(&book), [2, 3]);
    let book = pages(&p, CompileSettings { chapters_on_right: true, ..settings() });
    assert_eq!(begins(&book), [2, 4]);
    assert!(book.pages[3].lines.is_empty() && book.pages[3].number.is_none());
    // The number of the page counts the blank ones.
    assert_eq!(book.pages[4].number, Some(3));
    // A scene without a title begins where its text does.
    let scene = book.starts.iter().find(|s| s.doc == scenes[1]).unwrap();
    assert_eq!((scene.page, scene.title.as_str()), (4, "Escena"));
}

#[test]
fn every_paragraph_is_found_on_the_pages() {
    let (p, scenes) = project(20);
    let book = pages(&p, settings());
    for doc in scenes {
        let parts: Vec<_> = book.pages.iter().flat_map(|page| &page.parts).filter(|part| part.doc == doc).collect();
        // The blank paragraph that opens the text is not printed.
        for block in 1..=20 {
            let of: Vec<_> = parts.iter().filter(|part| part.block == Some(block)).collect();
            assert!(!of.is_empty(), "{block}");
            assert_eq!((of[0].from, of.last().unwrap().to), (0.0, 1.0), "{block}");
            assert!(of.windows(2).all(|w| w[0].to == w[1].from), "{block}");
        }
        assert!(parts.iter().all(|part| part.top >= 36.0 && part.top + part.height <= book.height - 35.9));
    }
}

#[test]
fn the_items_of_a_list_share_its_block() {
    let (mut p, scenes) = project(1);
    let item = |t: &str| ListItem { spans: vec![Span::new(t, vec![])] };
    let list = Block::ListOrdered { items: vec![item("Uno"), item("Dos"), item("Tres"), item("Cuatro")] };
    p.get_mut(scenes[0]).unwrap().content = RichDoc { blocks: vec![list] };
    let book = pages(&p, settings());
    let parts = book.pages[2].parts.iter().filter(|part| part.block == Some(0));
    let spans: Vec<_> = parts.map(|part| (part.from, part.to)).collect();
    assert_eq!(spans, [(0.0, 0.25), (0.25, 0.5), (0.5, 0.75), (0.75, 1.0)]);
}

#[test]
fn no_line_goes_alone_to_the_next_page() {
    let (p, _) = project(40);
    for size in [9.5, 10.0, 10.5, 11.0, 12.0] {
        let book = pages(&p, CompileSettings { font_size: size, ..settings() });
        for part in book.pages.iter().flat_map(|page| &page.parts) {
            // The paragraphs have between five and eight lines.
            assert!(part.to - part.from > 0.2, "{size}: {part:?}");
        }
    }
}

#[test]
fn a_long_title_takes_several_lines() {
    let (mut p, _) = project(1);
    p.manifest.name = "La larguísima historia de la casa que nadie quiso comprar".into();
    let book = pages(&p, settings());
    let title = &book.pages[0].lines;
    assert!(title.len() > 2);
    assert!(title.iter().all(|l| l.x >= 35.0), "{title:?}");
}

#[test]
fn the_header_goes_at_the_outer_side() {
    let (p, _) = project(12);
    let book = pages(&p, CompileSettings { header_text: "Mi novela".into(), ..settings() });
    let header = |page: usize| book.pages[page].lines.iter().find(|l| l.runs[0].1 == "Mi novela").map(|l| l.x);
    assert_eq!(header(2), None, "a chapter begins there");
    assert_eq!(header(3), Some(36.0));
    assert!(header(4).unwrap() > book.width / 2.0);
}

#[test]
fn a_book_without_text_still_has_its_title_page() {
    let mut p = build_project_from_template("blank/blank", "Mi novela".into(), None).unwrap();
    let draft = p.root_id(DocumentKind::DraftRoot).unwrap();
    let ids: Vec<Uuid> = p.children(Some(draft)).iter().map(|d| d.id).collect();
    for id in ids {
        p.documents.remove(&id);
    }
    let book = pages(&p, settings());
    assert_eq!((book.pages.len(), text_of(&book, 0).as_str()), (1, "Mi novela"));
}

#[test]
fn the_pdf_carries_the_fonts_it_uses() {
    if scribeforge_lib::fonts::find("Times New Roman").is_none() {
        return;
    }
    let (p, _) = project(3);
    let settings = CompileSettings { embed_fonts: true, font_family: "Times New Roman".into(), ..settings() };
    let pdf = compile(&p, &request(settings.clone())).unwrap();
    let s = String::from_utf8_lossy(&pdf);
    // The text and the titles in bold; italics are not used.
    assert_eq!(s.matches("/FontFile2").count(), 2);
    assert!(s.contains("/Subtype /TrueType /BaseFont /SCRIBA+"));
    // Not even named when no page has them.
    assert!(!s.contains("/Subtype /Type1"));
    assert!(pdf.len() < 200_000, "{}", pdf.len());

    // Every object is where the table says.
    let table = s.rfind("startxref\n").unwrap();
    let at: usize = s[table + 10..].lines().next().unwrap().parse().unwrap();
    let table = String::from_utf8_lossy(&pdf[at..]).into_owned();
    for (n, line) in table.lines().skip(3).take_while(|l| l.ends_with(" n ")).enumerate() {
        let off: usize = line[..10].parse().unwrap();
        let head = format!("{} 0 obj", n + 1);
        assert!(pdf[off..].starts_with(head.as_bytes()), "{head}");
    }
    assert_eq!(pages(&p, settings).fonts[0].bold, false);
}

#[test]
fn spanish_words_are_cut_when_the_lines_are_justified() {
    let (mut p, [scene, _]) = project(0);
    let words = "Extraordinariamente, los pescadores contemplaban aquellas embarcaciones desvencijadas. ";
    let block = Block::Paragraph { attrs: ParaAttrs::default(), spans: vec![Span::new(words.repeat(20), vec![])] };
    p.get_mut(scene).unwrap().content = RichDoc { blocks: vec![block] };
    let cut = |settings: CompileSettings| {
        let book = pages(&p, settings);
        let text = (0..book.pages.len()).map(|i| text_of(&book, i)).collect::<Vec<_>>().join("\n");
        let ends: Vec<bool> = text.lines().map(|l| l.ends_with('-')).collect();
        // Never three in a row.
        assert!(!ends.windows(3).any(|w| w == [true; 3]));
        // Nothing is lost on the way.
        assert_eq!(text.replace("-\n", "").replace('\n', " ").matches("embarcaciones").count(), 20);
        ends.iter().filter(|e| **e).count()
    };
    let on = CompileSettings { hyphenate: true, alignment: "justify".into(), ..settings() };
    assert!(cut(on.clone()) > 3);
    assert_eq!(cut(settings()), 0);
    assert_eq!(cut(CompileSettings { language: "en".into(), ..on.clone() }), 0);
    assert_eq!(cut(CompileSettings { alignment: "left".into(), ..on }), 0);
}

#[test]
fn word_mirrors_the_margins_too() {
    let (p, _) = project(1);
    let mut r = CompileRequest { format: CompileFormat::Docx, ..request(settings()) };
    let read = |bytes: Vec<u8>| {
        let mut zip = zip::ZipArchive::new(Cursor::new(bytes)).unwrap();
        let mut out = String::new();
        zip.by_name("word/settings.xml").ok()?.read_to_string(&mut out).ok()?;
        Some(out)
    };
    let found = read(compile(&p, &r).unwrap()).unwrap();
    assert!(found.contains("<w:mirrorMargins/></w:settings>"));
    (r.settings.hyphenate, r.settings.alignment) = (true, "justify".into());
    assert!(read(compile(&p, &r).unwrap()).unwrap().contains("<w:mirrorMargins/><w:autoHyphenation/>"));
    (r.settings.facing_pages, r.settings.hyphenate) = (false, false);
    assert!(read(compile(&p, &r).unwrap()).is_none());
}

#[test]
fn the_design_of_the_book_is_kept_in_the_project() {
    let (mut p, _) = project(1);
    let format = builtin("pocket").unwrap();
    // Until it has one of its own it follows the writing format.
    let usual = p.book.settings(&format, "es");
    assert!(usual.facing_pages && usual.page_size == "a5");
    assert!(p.book.is_empty());

    p.book.settings = Some(CompileSettings { page_size: "15x23cm".into(), ..usual });
    p.book.title = "Otro título".into();
    let dir = std::env::temp_dir().join(format!("scribeforge-book-{}", Uuid::new_v4()));
    std::fs::create_dir_all(&dir).unwrap();
    let path = dir.join("book.scri");
    write_project_to_path(&p, &path).unwrap();
    let again = read_project_from_path(&path).unwrap();
    std::fs::remove_dir_all(&dir).unwrap();
    assert_eq!(again.book, p.book);

    let design = again.book.settings(&format, "es");
    let book = book_pages(&again, &again.book.request(CompileFormat::Pdf, design));
    assert_eq!((book.width, book.height), (425.2, 651.97));
    assert!(text_of(&book, 0).starts_with("Otro título"));
}
