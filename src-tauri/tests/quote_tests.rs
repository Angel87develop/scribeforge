//! Tests for quotes: how they are stored, and how each compiled format shows
//! their styles.

use std::collections::HashSet;
use std::io::{Cursor, Read};

use scribeforge_lib::artwork;
use scribeforge_lib::compile::{compile, preset_settings, CompileFormat, CompileRequest, CompileSettings};
use scribeforge_lib::project::document::{Block, DocumentKind, Mark, ParaAttrs, RichDoc, Span};
use scribeforge_lib::project::model::Project;
use scribeforge_lib::quotes::{self, STYLES};
use scribeforge_lib::scene_breaks;
use scribeforge_lib::templates::build_project_from_template;

const TEXT: &str = "A defining line.\n— Ana";

fn paragraph(text: &str) -> Block {
    Block::Paragraph { attrs: ParaAttrs::default(), spans: vec![Span::new(text, vec![])] }
}

fn quote(design: &str, text: &str) -> Block {
    Block::BlockQuote {
        design: design.into(),
        attrs: ParaAttrs::default(),
        spans: vec![Span::new(text, vec![])],
    }
}

/// One chapter with these blocks.
fn project(blocks: Vec<Block>) -> Project {
    let mut p = build_project_from_template("blank/blank", "My Novel".into(), Some("Ana".into())).unwrap();
    let draft = p.root_id(DocumentKind::DraftRoot).unwrap();
    let folder = p.create_child(draft, DocumentKind::Folder, "Chapter One").unwrap();
    let scene = p.create_child(folder, DocumentKind::Document, "Scene").unwrap();
    p.get_mut(scene).unwrap().content = RichDoc { blocks };
    p
}

/// A quote in every style, with text around them.
fn all_styles() -> Project {
    let mut blocks = vec![paragraph("Before.")];
    for style in &STYLES {
        blocks.push(quote(style.id, TEXT));
        blocks.push(paragraph("After."));
    }
    project(blocks)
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

fn zip_text(bytes: &[u8], name: &str) -> String {
    let mut zip = zip::ZipArchive::new(Cursor::new(bytes)).unwrap();
    let mut out = String::new();
    zip.by_name(name).unwrap().read_to_string(&mut out).unwrap();
    out
}

#[test]
fn old_quotes_keep_their_form() {
    let json = r#"{"type":"block_quote","attrs":{},"spans":[{"text":"Hello"}]}"#;
    let block: Block = serde_json::from_str(json).unwrap();
    assert!(matches!(&block, Block::BlockQuote { design, .. } if design.is_empty()));
    // And they are written back without a style, so older versions read them.
    assert!(!serde_json::to_string(&block).unwrap().contains("design"));
}

#[test]
fn a_style_survives_a_round_trip() {
    let json = serde_json::to_string(&quote("spotlight", "Hello")).unwrap();
    assert!(json.contains(r#""design":"spotlight""#));
    let back: Block = serde_json::from_str(&json).unwrap();
    assert!(matches!(back, Block::BlockQuote { design, .. } if design == "spotlight"));
}

#[test]
fn html_draws_each_style() {
    let html = text(&all_styles(), CompileFormat::Html, "ebook");
    assert!(html.contains(quotes::stylesheet()));
    for style in &STYLES {
        assert!(html.contains(&format!("<blockquote class=\"quote quote-{}\">", style.id)), "{}", style.id);
        assert!(html.contains(&artwork::svg(style.mark.drawing())), "{}", style.id);
    }
    assert_eq!(html.matches("<p>A defining line.</p>\n<p>— Ana</p>\n</blockquote>").count(), STYLES.len());
}

#[test]
fn a_style_from_a_newer_version_is_the_first() {
    let html = text(&project(vec![quote("from-the-future", "Hello")]), CompileFormat::Html, "ebook");
    assert!(html.contains("<blockquote class=\"quote quote-classic\">"));
}

#[test]
fn the_alignment_of_a_quote_is_kept() {
    let mut block = quote("minimal", "Hello");
    if let Block::BlockQuote { attrs, .. } = &mut block {
        attrs.align = Some("right".into());
    }
    let p = project(vec![block]);
    assert!(text(&p, CompileFormat::Html, "ebook")
        .contains("<blockquote class=\"quote quote-minimal\" style=\"text-align: right\">"));
    let docx = zip_text(&output(&p, CompileFormat::Docx, "ebook"), "word/document.xml");
    assert!(docx.contains("<w:jc w:val=\"right\"/></w:pPr><w:r><w:t xml:space=\"preserve\">Hello"));
}

#[test]
fn manuscripts_only_indent_quotes() {
    let p = project(vec![quote("spotlight", TEXT)]);
    let html = text(&p, CompileFormat::Html, "manuscript");
    assert!(html.contains("<blockquote><p>A defining line.</p><p>— Ana</p></blockquote>"));
    assert!(!html.contains("quote-mark") && !html.contains("<svg"));
    let docx = zip_text(&output(&p, CompileFormat::Docx, "manuscript"), "word/document.xml");
    assert!(docx.contains("<w:pStyle w:val=\"Quote\"/>"));
    assert!(!docx.contains("<w:tbl>"));
    let pdf = output(&p, CompileFormat::Pdf, "manuscript");
    let pdf = String::from_utf8_lossy(&pdf);
    assert!(pdf.contains("defining"));
    assert!(!pdf.contains(" c h "));
}

#[test]
fn plain_formats_mark_every_line() {
    let p = project(vec![quote("modern", TEXT)]);
    assert!(text(&p, CompileFormat::Txt, "ebook").contains("\n    A defining line.\n    — Ana\n"));
    assert!(text(&p, CompileFormat::Markdown, "ebook").contains("\n> A defining line.\n>\n> — Ana\n"));
}

#[test]
fn epub_chapters_with_quotes_are_valid() {
    let bytes = output(&all_styles(), CompileFormat::Epub, "ebook");
    let chapter = zip_text(&bytes, "OEBPS/chapter-1.xhtml").replace("<!DOCTYPE html>\n", "");
    assert_eq!(chapter.matches("class=\"quote-mark\"").count(), STYLES.len());
    assert!(roxmltree::Document::parse(&chapter).is_ok());
    assert!(zip_text(&bytes, "OEBPS/content.opf").contains("properties=\"svg\""));
}

#[test]
fn pdf_draws_a_box_for_each_quote() {
    let pdf = output(&all_styles(), CompileFormat::Pdf, "ebook");
    let s = String::from_utf8_lossy(&pdf).into_owned();
    assert!(!s.contains("NaN") && !s.contains("inf "));
    // One mark each, and the style set in a sans serif uses its own font.
    assert_eq!(s.matches("q 1 J 1 j\n").count(), STYLES.len());
    assert!(s.contains("/F6 11.00 Tf"));
    assert!(s.contains("/BaseFont /Helvetica-Bold "));
}

#[test]
fn a_quote_longer_than_a_page_goes_on() {
    let long = vec!["One of many lines."; 120].join("\n");
    let pdf = output(&project(vec![quote("classic", &long)]), CompileFormat::Pdf, "ebook");
    let s = String::from_utf8_lossy(&pdf).into_owned();
    let pages: Vec<&str> =
        s.split("endstream").filter(|p| p.contains("many")).collect();
    assert!(pages.len() > 1);
    // The mark opens the quote once; every page has its band.
    assert_eq!(s.matches("q 1 J 1 j\n").count(), 1);
    assert_eq!(s.matches(" re f Q\n").count(), pages.len());
    assert_eq!(s.matches("many").count(), 120);
}

#[test]
fn docx_sets_each_quote_in_a_table() {
    let mut p = all_styles();
    let bytes = output(&p, CompileFormat::Docx, "ebook");
    let xml = zip_text(&bytes, "word/document.xml");
    let doc = roxmltree::Document::parse(&xml).unwrap();
    let name = |n: &roxmltree::Node| n.tag_name().name().to_string();
    let tables: Vec<_> = doc.descendants().filter(|n| name(n) == "tbl").collect();
    assert_eq!(tables.len(), STYLES.len());
    for table in tables {
        // Word joins two tables that touch, and needs a paragraph at the end.
        for side in [table.prev_sibling_element(), table.next_sibling_element()] {
            assert_eq!(side.map(|n| name(&n)).as_deref(), Some("p"));
        }
        // Every cell holds at least one paragraph, and ends in one.
        for cell in table.descendants().filter(|n| name(n) == "tc") {
            assert_eq!(cell.last_element_child().map(|n| name(&n)).as_deref(), Some("p"));
        }
    }
    let ids: Vec<&str> =
        doc.descendants().filter(|n| name(n) == "docPr").filter_map(|n| n.attribute("id")).collect();
    assert_eq!(ids.len(), STYLES.len());
    assert_eq!(ids.iter().collect::<HashSet<_>>().len(), ids.len());

    // A quote that opens a chapter starts the page itself.
    let draft = p.root_id(DocumentKind::DraftRoot).unwrap();
    let folder = p.create_child(draft, DocumentKind::Document, "Two").unwrap();
    p.get_mut(folder).unwrap().content = RichDoc { blocks: vec![quote("framed", "Hello")] };
    let xml = zip_text(&output(&p, CompileFormat::Docx, "ebook"), "word/document.xml");
    assert!(roxmltree::Document::parse(&xml).is_ok());
}

#[test]
fn marks_inside_a_quote_are_kept() {
    let block = Block::BlockQuote {
        design: "classic".into(),
        attrs: ParaAttrs::default(),
        spans: vec![
            Span::new("One ", vec![]),
            Span::new("two", vec![Mark::Bold]),
        ],
    };
    let docx = zip_text(&output(&project(vec![block]), CompileFormat::Docx, "ebook"), "word/document.xml");
    assert!(docx.contains("<w:rPr><w:i/></w:rPr><w:t xml:space=\"preserve\">One "));
    assert!(docx.contains("<w:rPr><w:b/><w:i/></w:rPr><w:t xml:space=\"preserve\">two"));
}

#[test]
fn pictures_of_quotes_and_breaks_do_not_mix() {
    let breaks: HashSet<&str> = scene_breaks::all().iter().map(|d| d.id.as_str()).collect();
    for mark in quotes::marks() {
        assert!(!breaks.contains(mark.id.as_str()), "{} names two pictures", mark.id);
    }
}
