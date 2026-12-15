//! Tests for scene breaks: how they are stored, and how each compiled format
//! shows them.

use std::io::{Cursor, Read};

use scribeforge_lib::compile::{compile, preset_settings, CompileFormat, CompileRequest, CompileSettings};
use scribeforge_lib::project::document::{Block, DocumentKind, ParaAttrs, RichDoc, Span};
use scribeforge_lib::project::manifest::ProjectConfig;
use scribeforge_lib::project::model::Project;
use scribeforge_lib::templates::build_project_from_template;
use scribeforge_lib::{artwork, quotes, scene_breaks};

fn paragraph(text: &str) -> Block {
    Block::Paragraph { attrs: ParaAttrs::default(), spans: vec![Span::new(text, vec![])] }
}

fn scene_break(design: &str) -> Block {
    Block::Divider { design: design.into() }
}

/// One chapter whose scenes are separated by the given designs.
fn project(designs: &[&str]) -> Project {
    let mut p = build_project_from_template("blank/blank", "My Novel".into(), Some("Ana".into())).unwrap();
    let draft = p.root_id(DocumentKind::DraftRoot).unwrap();
    let folder = p.create_child(draft, DocumentKind::Folder, "Chapter One").unwrap();
    let scene = p.create_child(folder, DocumentKind::Document, "Scene").unwrap();
    let mut blocks = vec![paragraph("The first scene.")];
    for d in designs {
        blocks.push(scene_break(d));
        blocks.push(paragraph("The next scene."));
    }
    p.get_mut(scene).unwrap().content = RichDoc { blocks };
    p
}

fn output(p: &Project, format: CompileFormat, preset: &str) -> Vec<u8> {
    let request = CompileRequest {
        format,
        // The fonts of each computer are others.
        settings: CompileSettings { embed_fonts: false, ..preset_settings(preset).unwrap() },
        include: Vec::new(),
        title: None,
        author: None,
    };
    compile(p, &request).unwrap()
}

fn text(p: &Project, format: CompileFormat, preset: &str) -> String {
    String::from_utf8(output(p, format, preset)).unwrap()
}

fn zip_names(bytes: &[u8]) -> Vec<String> {
    let zip = zip::ZipArchive::new(Cursor::new(bytes)).unwrap();
    zip.file_names().map(str::to_string).collect()
}

fn zip_bytes(bytes: &[u8], name: &str) -> Vec<u8> {
    let mut zip = zip::ZipArchive::new(Cursor::new(bytes)).unwrap();
    let mut out = Vec::new();
    zip.by_name(name).unwrap().read_to_end(&mut out).unwrap();
    out
}

fn zip_text(bytes: &[u8], name: &str) -> String {
    String::from_utf8(zip_bytes(bytes, name)).unwrap()
}

#[test]
fn old_dividers_are_the_basic_line() {
    let doc: RichDoc = serde_json::from_str(r#"{"blocks":[{"type":"divider"}]}"#).unwrap();
    assert!(matches!(&doc.blocks[0], Block::Divider { design } if design.is_empty()));
    // And they are written back as they were, so older versions read them.
    assert_eq!(serde_json::to_string(&doc.blocks[0]).unwrap(), r#"{"type":"divider"}"#);
}

#[test]
fn a_design_survives_a_round_trip() {
    let json = serde_json::to_string(&scene_break("crossed-swords")).unwrap();
    assert_eq!(json, r#"{"type":"divider","design":"crossed-swords"}"#);
    let back: Block = serde_json::from_str(&json).unwrap();
    assert!(matches!(back, Block::Divider { design } if design == "crossed-swords"));
}

#[test]
fn the_project_remembers_its_design() {
    let old: ProjectConfig = serde_json::from_str("{}").unwrap();
    assert_eq!(old.scene_break, "");
    let config = ProjectConfig { scene_break: "hedera".into(), ..ProjectConfig::default() };
    let back: ProjectConfig = serde_json::from_str(&serde_json::to_string(&config).unwrap()).unwrap();
    assert_eq!(back.scene_break, "hedera");
}

#[test]
fn breaks_do_not_count_as_words() {
    let p = project(&["hedera", ""]);
    let words: u32 = p.documents.values().map(|d| d.content.word_count()).sum();
    assert_eq!(words, 9);
}

#[test]
fn html_draws_each_design() {
    let html = text(&project(&["hedera", "crossed-swords", "from-the-future"]), CompileFormat::Html, "ebook");
    assert_eq!(html.matches("<div class=\"scene-break\" role=\"separator\">").count(), 3);
    assert!(html.contains(&artwork::svg(scene_breaks::find("hedera"))));
    assert!(html.contains(&artwork::svg(scene_breaks::find("crossed-swords"))));
    // A design this version does not know is the basic line.
    assert!(html.contains(&artwork::svg(scene_breaks::find("line"))));
}

#[test]
fn every_drawing_is_valid_xml() {
    for d in scene_breaks::all().iter().chain(quotes::marks()) {
        let svg = artwork::svg(d);
        assert!(roxmltree::Document::parse(&svg).is_ok(), "{}", d.id);
    }
}

#[test]
fn manuscripts_use_the_separator_text() {
    let p = project(&["hedera"]);
    let html = text(&p, CompileFormat::Html, "manuscript");
    assert!(html.contains("<p class=\"separator\">#</p>"));
    assert!(!html.contains("<svg"));
    let pdf = output(&p, CompileFormat::Pdf, "manuscript");
    assert!(String::from_utf8_lossy(&pdf).contains("(#)"));
    let docx = output(&p, CompileFormat::Docx, "manuscript");
    assert!(zip_text(&docx, "word/document.xml").contains(">#</w:t>"));
    assert!(!zip_names(&docx).iter().any(|n| n.starts_with("word/media/")));
    // The screenplay preset has a blank separator, but a break is never lost.
    assert!(text(&p, CompileFormat::Html, "screenplay").contains("<p class=\"separator\">* * *</p>"));
}

#[test]
fn plain_formats_keep_their_marks() {
    let p = project(&["hedera"]);
    assert!(text(&p, CompileFormat::Txt, "ebook").contains("\n----\n"));
    assert!(text(&p, CompileFormat::Markdown, "ebook").contains("\n---\n"));
}

#[test]
fn epub_declares_the_chapters_with_drawings() {
    let bytes = output(&project(&["hedera"]), CompileFormat::Epub, "ebook");
    let chapter = zip_text(&bytes, "OEBPS/chapter-1.xhtml");
    assert!(chapter.contains("<svg "));
    let chapter = chapter.replace("<!DOCTYPE html>\n", "");
    assert!(roxmltree::Document::parse(&chapter).is_ok());
    let opf = zip_text(&bytes, "OEBPS/content.opf");
    assert!(opf.contains("href=\"chapter-1.xhtml\" media-type=\"application/xhtml+xml\" properties=\"svg\"/>"));

    let plain = output(&project(&[]), CompileFormat::Epub, "ebook");
    assert!(!zip_text(&plain, "OEBPS/content.opf").contains("properties=\"svg\""));
}

#[test]
fn pdf_draws_paths() {
    let with = output(&project(&["hedera", "hedera"]), CompileFormat::Pdf, "ebook");
    let s = String::from_utf8_lossy(&with).into_owned();
    assert_eq!(s.matches("q 1 J 1 j\n").count(), 2);
    assert_eq!(s.matches("\nQ\n").count(), 2);
    assert!(!s.contains("(* * *)"));
    assert!(!s.contains("NaN") && !s.contains("inf "));
}

#[test]
fn a_break_moves_to_the_next_page_with_its_scene() {
    let pdf = output(&project(&["castle"; 120]), CompileFormat::Pdf, "ebook");
    let s = String::from_utf8_lossy(&pdf).into_owned();
    let pages: Vec<&str> = s.split("stream\n").filter(|p| p.contains("\nQ\n")).collect();
    assert!(pages.len() > 3);
    for page in pages {
        // The last thing on a page is text, never a lonely break.
        let after = &page[page.rfind("\nQ\n").unwrap()..];
        assert!(after.contains("(The next scene.)"), "a break ends the page");
    }
}

#[test]
fn docx_embeds_one_picture_per_design() {
    let bytes = output(&project(&["hedera", "castle", "hedera"]), CompileFormat::Docx, "ebook");
    let mut media: Vec<String> =
        zip_names(&bytes).into_iter().filter(|n| n.starts_with("word/media/")).collect();
    media.sort();
    assert_eq!(media, ["word/media/castle.png", "word/media/hedera.png"]);
    assert!(zip_bytes(&bytes, "word/media/hedera.png").starts_with(b"\x89PNG"));

    let xml = zip_text(&bytes, "word/document.xml");
    let doc = roxmltree::Document::parse(&xml).unwrap();
    let embeds: Vec<&str> = doc
        .descendants()
        .filter(|n| n.tag_name().name() == "blip")
        .filter_map(|n| n.attributes().find(|a| a.name() == "embed").map(|a| a.value()))
        .collect();
    assert_eq!(embeds, ["rId10", "rId11", "rId10"]);
    let ids: Vec<&str> =
        doc.descendants().filter(|n| n.tag_name().name() == "docPr").filter_map(|n| n.attribute("id")).collect();
    assert_eq!(ids, ["1", "2", "3"]);

    let rels = zip_text(&bytes, "word/_rels/document.xml.rels");
    assert!(rels.contains("Id=\"rId10\"") && rels.contains("Target=\"media/hedera.png\""));
    assert!(zip_text(&bytes, "[Content_Types].xml").contains("Extension=\"png\""));
}

#[test]
fn every_design_becomes_a_picture() {
    for d in scene_breaks::all().iter().chain(quotes::marks()) {
        let png = artwork::png(d, 64).unwrap_or_else(|| panic!("{} is not drawn", d.id));
        let picture = tiny_skia::Pixmap::decode_png(&png).unwrap();
        assert!(picture.pixels().iter().any(|p| p.alpha() > 0), "{} is empty", d.id);
    }
}
