//! The cover of the book: how it is kept, the file for the printer and the
//! e-book that carries it.

use std::io::{Cursor, Read};

use scribeforge_lib::compile::{compile, preset_settings, CompileFormat, CompileRequest};
use scribeforge_lib::cover::{write_pdf, Cover, Item, Mark, Picture, Printed, Text, What};
use scribeforge_lib::project::document::DocumentKind;
use scribeforge_lib::project::model::{AssetData, Project};
use scribeforge_lib::storage::{read_project_from_path, write_project_to_path};
use scribeforge_lib::templates::build_project_from_template;
use uuid::Uuid;

/// Enough of a JPEG for who only looks at its first bytes.
const JPEG: &[u8] = &[0xFF, 0xD8, 0xFF, 0xE0, 1, 2, 3, 4, 0xFF, 0xD9];

fn item(what: What) -> Item {
    Item { id: Uuid::new_v4(), panel: "front".into(), x: 0.0, y: -40.0, w: 120.0, h: 40.0, turn: 0.0, opacity: 1.0, color: "#ffffff".into(), locked: false, own: false, what }
}

/// A project whose cover has a title, a picture and a front.
fn project() -> (Project, [Uuid; 3]) {
    let mut p = build_project_from_template("blank/blank", "La marea".into(), Some("Ana".into())).unwrap();
    let draft = p.root_id(DocumentKind::DraftRoot).unwrap();
    p.create_child(draft, DocumentKind::Document, "Uno").unwrap();
    let ids = [Uuid::new_v4(), Uuid::new_v4(), Uuid::new_v4()];
    for id in ids {
        p.assets.insert(id, AssetData { bytes: JPEG.to_vec(), mime_type: "image/jpeg".into(), filename: "x".into() });
    }
    let picture = Picture { asset: ids[0], zoom: 1.0, dx: 0.0, dy: 0.0, tone: String::new(), shade: 0.0 };
    let title = Text { field: "title".into(), font: "Georgia".into(), size: 48.0, align: "center".into(), leading: 1.1, ..Text::default() };
    p.cover = Some(Cover { items: vec![item(What::Text(title)), item(What::Picture(picture))], front: Some(ids[1]), ..Cover::default() });
    (p, ids)
}

#[test]
fn the_cover_is_kept_with_its_pictures() {
    let (p, [picture, front, loose]) = project();
    let used = p.used_assets();
    assert!(used.contains(&picture) && used.contains(&front) && !used.contains(&loose));

    let path = std::env::temp_dir().join(format!("scribeforge-cover-{}.scri", Uuid::new_v4()));
    write_project_to_path(&p, &path).unwrap();
    let again = read_project_from_path(&path).unwrap();
    std::fs::remove_file(&path).unwrap();
    assert_eq!(again.cover, p.cover);
    assert!(again.assets.contains_key(&picture) && again.assets.contains_key(&front));
}

#[test]
fn strange_numbers_are_put_right() {
    let mut cover = project().0.cover.unwrap();
    (cover.bleed, cover.width, cover.pages) = (f32::NAN, -4.0, Some(0));
    cover.items[0].x = f32::INFINITY;
    cover.sanitize();
    assert_eq!((cover.bleed, cover.width, cover.pages), (3.0, 50.0, Some(1)));
    assert_eq!(cover.items[0].x, 0.0);
}

#[test]
fn the_ebook_opens_with_its_cover() {
    let (mut p, _) = project();
    let request = CompileRequest { format: CompileFormat::Epub, settings: preset_settings("ebook").unwrap(), include: Vec::new(), title: None, author: None };
    let read = |bytes: Vec<u8>, name: &str| {
        let mut zip = zip::ZipArchive::new(Cursor::new(bytes)).unwrap();
        let mut out = Vec::new();
        zip.by_name(name).ok()?.read_to_end(&mut out).ok()?;
        Some(out)
    };
    let epub = compile(&p, &request).unwrap();
    assert_eq!(read(epub.clone(), "OEBPS/cover.jpg").as_deref(), Some(JPEG));
    assert!(read(epub.clone(), "OEBPS/cover.xhtml").is_some());
    let opf = String::from_utf8(read(epub, "OEBPS/content.opf").unwrap()).unwrap();
    assert!(opf.contains("properties=\"cover-image\"") && opf.contains("<meta name=\"cover\" content=\"cover-picture\"/>"));
    assert!(opf.find("idref=\"cover\"").unwrap() < opf.find("idref=\"ch1\"").unwrap());

    p.cover = None;
    let epub = compile(&p, &request).unwrap();
    assert!(read(epub.clone(), "OEBPS/cover.jpg").is_none());
    assert!(!String::from_utf8(read(epub, "OEBPS/content.opf").unwrap()).unwrap().contains("cover"));
}

#[test]
fn the_printer_gets_the_whole_sheet() {
    // 148 x 210, with a spine of 20 and 3 beyond each side.
    let bars = Mark::Bars { bars: vec![[0.0, 0.0, 0.33, 22.85]], x: 20.0, y: 180.0, turn: 0.0, color: [0.0; 3] };
    let mut sheet = Printed { title: "La marea".into(), width: 322.0, height: 216.0, bleed: 3.0, folds: vec![151.0, 171.0], over: vec![bars], ..Printed::default() };
    let pdf = String::from_utf8_lossy(&write_pdf(&sheet, JPEG, (3803, 2551)).unwrap()).into_owned();
    assert!(pdf.contains("/MediaBox [0 0 912.756 612.284]"), "{pdf}");
    assert!(pdf.contains("/TrimBox [8.504 8.504 904.252 603.780]"), "{pdf}");
    assert!(pdf.contains("/Width 3803 /Height 2551"));

    // With marks there is room around it, and the cut stays in its place.
    sheet.marks = true;
    let pdf = String::from_utf8_lossy(&write_pdf(&sheet, JPEG, (3803, 2551)).unwrap()).into_owned();
    assert!(pdf.contains("/BleedBox [22.677 22.677 935.433 634.961]"), "{pdf}");
}

#[test]
fn the_letters_go_as_letters() {
    if scribeforge_lib::fonts::find("Times New Roman").is_none() {
        return;
    }
    let text = |bold: bool, font: &str| Mark::Text {
        text: "Avión".into(),
        font: font.into(),
        bold,
        italic: false,
        size: 40.0,
        x: 30.0,
        y: 60.0,
        turn: 0.0,
        color: [1.0, 0.9, 0.5],
        at: vec![0.0, 26.0, 45.0, 56.0, 76.0],
    };
    let sheet = |over: Vec<Mark>| Printed { title: "Avión".into(), width: 200.0, height: 200.0, over, ..Printed::default() };
    let pdf = write_pdf(&sheet(vec![text(false, "Times New Roman"), text(true, "Times New Roman"), text(false, "times new roman")]), JPEG, (10, 10)).unwrap();
    let found = String::from_utf8_lossy(&pdf);
    // Two styles, whatever times they are used.
    assert_eq!(found.matches("/FontFile2").count(), 2);
    assert!(found.contains("/F1 7 0 R /F2 8 0 R "));
    assert!(write_pdf(&sheet(vec![text(false, "No Such Font")]), JPEG, (10, 10)).is_none());
}
