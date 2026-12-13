//! Tests for the pictures of the text: how they are stored, which ones are
//! kept when saving, and that the rest of the program lets them be.

use std::path::PathBuf;

use scribeforge_lib::compile::{compile, preset_settings, CompileFormat, CompileRequest};
use scribeforge_lib::project::document::{
    Block, DocumentKind, ImageAlign, ImageLayout, ParaAttrs, RichDoc, Span, TextImage,
};
use scribeforge_lib::project::model::{AssetData, Project};
use scribeforge_lib::storage::{read_project_from_path, write_project_to_path};
use scribeforge_lib::templates::build_project_from_template;
use scribeforge_lib::writing::replace::{self, FindOptions};
use uuid::Uuid;

struct TempFile(PathBuf);

impl TempFile {
    fn new() -> Self {
        Self(std::env::temp_dir().join(format!("sf-images-{}.scri", Uuid::new_v4())))
    }
}

impl Drop for TempFile {
    fn drop(&mut self) {
        let _ = std::fs::remove_file(&self.0);
    }
}

fn paragraph(text: &str) -> Block {
    Block::Paragraph { attrs: ParaAttrs::default(), spans: vec![Span::new(text, vec![])] }
}

fn store(p: &mut Project, bytes: &[u8]) -> Uuid {
    let id = Uuid::new_v4();
    p.assets.insert(id, AssetData { bytes: bytes.to_vec(), mime_type: "image/png".into(), filename: "picture".into() });
    id
}

/// A project with one scene, and the id of the scene.
fn project() -> (Project, Uuid) {
    let mut p = build_project_from_template("blank/blank", "My Novel".into(), Some("Ana".into())).unwrap();
    let draft = p.root_id(DocumentKind::DraftRoot).unwrap();
    let scene = p.create_child(draft, DocumentKind::Document, "Scene").unwrap();
    (p, scene)
}

fn save_and_open(p: &Project) -> Project {
    let file = TempFile::new();
    write_project_to_path(p, &file.0).unwrap();
    read_project_from_path(&file.0).unwrap()
}

#[test]
fn only_what_is_not_the_default_is_written() {
    let mut image = TextImage::new(Uuid::nil(), 1.5, 0.5);
    let json = serde_json::to_string(&Block::Image(image)).unwrap();
    assert_eq!(json, format!(r#"{{"type":"image","id":"{}","ratio":1.5,"width":0.5}}"#, Uuid::nil()));

    image.layout = ImageLayout::Wrap;
    image.align = ImageAlign::Right;
    image.opacity = 0.5;
    let json = serde_json::to_string(&Block::Image(image)).unwrap();
    assert!(json.contains(r#""opacity":0.5,"layout":"wrap","align":"right""#), "{json}");
    assert!(matches!(serde_json::from_str(&json).unwrap(), Block::Image(read) if read == image));
}

#[test]
fn pictures_survive_saving() {
    let (mut p, scene) = project();
    let (own_line, in_sentence) = (store(&mut p, b"one"), store(&mut p, b"two"));
    let mut behind = TextImage::new(own_line, 1.5, 0.4);
    behind.layout = ImageLayout::Behind;
    behind.opacity = 0.25;
    (behind.x, behind.y) = (0.1, 0.2);
    let inline = TextImage::new(in_sentence, 1.0, 0.05);
    p.get_mut(scene).unwrap().content = RichDoc {
        blocks: vec![
            Block::Image(behind),
            Block::Paragraph {
                attrs: ParaAttrs::default(),
                spans: vec![Span::new("A ", vec![]), Span::image(inline), Span::new(" B", vec![])],
            },
        ],
    };

    let read = save_and_open(&p);
    let blocks = &read.get(scene).unwrap().content.blocks;
    assert!(matches!(&blocks[0], Block::Image(i) if *i == behind));
    assert!(matches!(&blocks[1], Block::Paragraph { spans, .. } if spans[1].image == Some(inline) && spans[2].text == " B"));
    assert_eq!(read.assets[&own_line].bytes, b"one");
    assert_eq!(read.assets[&in_sentence].bytes, b"two");
}

#[test]
fn saving_keeps_only_the_pictures_in_use() {
    let (mut p, scene) = project();
    let (used, unused) = (store(&mut p, b"used"), store(&mut p, b"unused"));
    p.get_mut(scene).unwrap().content = RichDoc { blocks: vec![Block::Image(TextImage::new(used, 1.0, 1.0))] };

    let read = save_and_open(&p);
    assert!(read.assets.contains_key(&used));
    assert!(!read.assets.contains_key(&unused));
    // Still at hand here: undoing in the editor may bring it back.
    assert!(p.assets.contains_key(&unused));
}

#[test]
fn snapshots_keep_the_pictures_they_show() {
    let (mut p, scene) = project();
    let id = store(&mut p, b"old");
    p.get_mut(scene).unwrap().content = RichDoc { blocks: vec![Block::Image(TextImage::new(id, 1.0, 1.0))] };
    p.take_snapshot(scene, "before").unwrap();
    p.get_mut(scene).unwrap().content = RichDoc { blocks: vec![paragraph("No picture.")] };

    assert!(save_and_open(&p).assets.contains_key(&id));
}

#[test]
fn copies_of_a_document_share_its_pictures() {
    let (mut p, scene) = project();
    let id = store(&mut p, b"shared");
    p.get_mut(scene).unwrap().content = RichDoc { blocks: vec![Block::Image(TextImage::new(id, 1.0, 1.0))] };
    let copy = p.duplicate(scene).unwrap();
    assert!(matches!(&p.get(copy).unwrap().content.blocks[0], Block::Image(i) if i.id == id));

    // And deleting one of them does not take the picture from the other.
    p.purge_subtree(scene).unwrap();
    assert!(save_and_open(&p).assets.contains_key(&id));
}

#[test]
fn pictures_are_not_text() {
    let (mut p, scene) = project();
    let doc = p.get_mut(scene).unwrap();
    doc.content = RichDoc {
        blocks: vec![
            Block::Image(TextImage::new(Uuid::new_v4(), 1.0, 1.0)),
            Block::Paragraph {
                attrs: ParaAttrs::default(),
                spans: vec![
                    Span::new("red ", vec![]),
                    Span::image(TextImage::new(Uuid::new_v4(), 1.0, 0.1)),
                    Span::new("red", vec![]),
                ],
            },
        ],
    };
    assert_eq!(doc.content.word_count(), 2);

    let options: FindOptions = serde_json::from_str(r#"{"query":"red"}"#).unwrap();
    assert_eq!(replace::replace(&mut p, &options, "blue", None).unwrap().replaced, 2);
    let content = &p.get(scene).unwrap().content;
    assert_eq!(content.image_ids().len(), 2);
    let Block::Paragraph { spans, .. } = &content.blocks[1] else { panic!() };
    let parts: Vec<_> = spans.iter().map(|s| if s.image.is_some() { "[]" } else { s.text.as_str() }).collect();
    assert_eq!(parts.concat(), "blue []blue");
}

#[test]
fn compiling_leaves_the_pictures_out() {
    let (mut p, scene) = project();
    let id = store(&mut p, b"not really a picture");
    p.get_mut(scene).unwrap().content = RichDoc {
        blocks: vec![paragraph("Before."), Block::Image(TextImage::new(id, 1.0, 1.0)), paragraph("After.")],
    };
    for format in [CompileFormat::Pdf, CompileFormat::Docx, CompileFormat::Epub, CompileFormat::Html, CompileFormat::Markdown] {
        let request = CompileRequest {
            format,
            settings: preset_settings("manuscript").unwrap(),
            include: Vec::new(),
            title: None,
            author: None,
        };
        let bytes = compile(&p, &request).unwrap();
        assert!(!bytes.is_empty());
        if matches!(format, CompileFormat::Html | CompileFormat::Markdown) {
            let text = String::from_utf8(bytes).unwrap();
            assert!(text.contains("Before.") && text.contains("After."));
            assert!(!text.contains("<img") && !text.contains("!["));
        }
    }
}
