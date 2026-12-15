//! Integration tests for characters: counting names in the manuscript,
//! automatic colours, shared names, and portraits through saving,
//! duplicating and purging.

use std::collections::HashSet;

use scribeforge_lib::characters;
use scribeforge_lib::project::document::{
    CharacterProfile, DocumentKind, Portrait, PortraitView, RichDoc, Sheet, SheetField,
};
use scribeforge_lib::project::model::{AssetData, Project};
use scribeforge_lib::storage::{read_project_from_path, write_project_to_path};
use scribeforge_lib::templates::build_project_from_template;
use uuid::Uuid;

fn fresh() -> Project {
    build_project_from_template("blank/blank", "Cast".into(), None).unwrap()
}

fn chapter(p: &mut Project, parent: Uuid, title: &str, text: &str) -> Uuid {
    let id = p.create_child(parent, DocumentKind::Document, title).unwrap();
    p.get_mut(id).unwrap().content = RichDoc::from_paragraph(text);
    id
}

fn character(p: &mut Project, name: &str) -> Uuid {
    let research = p.root_id(DocumentKind::ResearchRoot).unwrap();
    let id = p.create_child(research, DocumentKind::Research, name).unwrap();
    let n = characters::sheets(p).len() as i64;
    let d = p.get_mut(id).unwrap();
    d.sheet = Some(Sheet { kind: "character".into(), ..Default::default() });
    // Distinct creation times, in the order they are added.
    d.created_at += chrono::Duration::seconds(n);
    id
}

fn profile(p: &mut Project, id: Uuid) -> &mut CharacterProfile {
    p.get_mut(id).unwrap().character.get_or_insert_with(Default::default)
}

#[test]
fn counts_only_the_story() {
    let mut p = fresh();
    let draft = p.root_id(DocumentKind::DraftRoot).unwrap();
    let research = p.root_id(DocumentKind::ResearchRoot).unwrap();
    let one = chapter(&mut p, draft, "Cap 1", "Elena Ruiz abrió. Elena miró a Marcos.");
    let two = chapter(&mut p, draft, "Cap 2", "Marcos esperaba.\n\nELENA gritó.");
    let gone = chapter(&mut p, draft, "Borrador", "Elena Elena Elena");
    p.move_to_trash(gone).unwrap();
    chapter(&mut p, research, "Notas", "Elena nació en Lugo.");
    let elena = character(&mut p, "Elena Ruiz");
    let marcos = character(&mut p, "Marcos");
    let nadie = character(&mut p, "Tomás");
    p.get_mut(elena).unwrap().content = RichDoc::from_paragraph("Elena es farera.");

    let list = characters::list(&p);
    assert_eq!(list.iter().map(|c| c.id).collect::<Vec<_>>(), vec![elena, marcos, nadie]);
    assert_eq!(list.iter().map(|c| c.total).collect::<Vec<_>>(), vec![3, 2, 0]);
    assert_eq!(list[0].by_document[&one], 2);
    assert_eq!(list[0].by_document[&two], 1);
    assert_eq!(list[0].aliases, vec!["Elena"]);

    // A sheet kept inside the manuscript is not part of the story either.
    p.move_node(elena, draft, 0).unwrap();
    assert_eq!(characters::list(&p)[0].total, 3);
    p.move_to_trash(marcos).unwrap();
    assert_eq!(characters::list(&p).len(), 2);
}

#[test]
fn the_age_is_the_number_of_its_field() {
    let mut p = fresh();
    for (label, value) in [("Edad", "unos 34 años"), ("age", "7"), ("Age", "nobody knows"), ("Full name", "12")] {
        let id = character(&mut p, value);
        let field = SheetField { label: label.into(), value: value.into() };
        p.get_mut(id).unwrap().sheet.as_mut().unwrap().fields.push(field);
    }
    let ages: Vec<_> = characters::list(&p).into_iter().map(|c| c.age).collect();
    assert_eq!(ages, vec![Some(34), Some(7), None, None]);
}

#[test]
fn a_name_belongs_to_one_character() {
    let mut p = fresh();
    let draft = p.root_id(DocumentKind::DraftRoot).unwrap();
    chapter(&mut p, draft, "Cap 1", "Elena habló con Elena Gómez y con Nena.");
    let ruiz = character(&mut p, "Elena Ruiz");
    let gomez = character(&mut p, "Elena Gómez");

    // Both suggest "Elena": nobody gets it until the user decides.
    let list = characters::list(&p);
    assert_eq!((list[0].total, list[1].total), (0, 1));

    profile(&mut p, ruiz).aliases = Some(vec![" Elena ".into(), "elena ruiz".into(), "Nena".into(), "".into()]);
    let list = characters::list(&p);
    assert_eq!(list[0].aliases, vec!["Elena", "Nena"]);
    assert_eq!((list[0].total, list[1].total), (2, 1));

    // Someone called just "Elena" takes the name back.
    let elena = character(&mut p, "Elena");
    let list = characters::list(&p);
    assert_eq!(list.iter().map(|c| c.total).collect::<Vec<_>>(), vec![1, 1, 1]);
    assert_eq!(list[2].id, elena);
    assert_eq!(list[1].id, gomez);
}

#[test]
fn colours_are_distinct_and_stay() {
    let mut p = fresh();
    let ids: Vec<Uuid> = (0..14).map(|i| character(&mut p, &format!("Persona{i}"))).collect();
    let before: Vec<String> = characters::list(&p).into_iter().map(|c| c.color).collect();
    assert_eq!(before[..12].iter().collect::<HashSet<_>>().len(), 12);

    profile(&mut p, ids[1]).color = "#123456".into();
    for id in &ids {
        characters::fix_color(&mut p, *id);
    }
    let fixed: Vec<String> = characters::list(&p).into_iter().map(|c| c.color).collect();
    assert_eq!(fixed[1], "#123456");
    p.move_to_trash(ids[0]).unwrap();
    let after: Vec<String> = characters::list(&p).into_iter().map(|c| c.color).collect();
    assert_eq!(after, fixed[1..]);
}

#[test]
fn portraits_travel_with_the_character() {
    let mut p = fresh();
    let ana = character(&mut p, "Ana");
    let image = Uuid::new_v4();
    let view = PortraitView { x: 0.25, y: 0.75, zoom: 2.0 };
    p.assets.insert(
        image,
        AssetData { bytes: vec![1, 2, 3], mime_type: "image/webp".into(), filename: "portrait".into() },
    );
    *profile(&mut p, ana) = CharacterProfile {
        color: "#3c7cc0".into(),
        aliases: Some(vec!["Anita".into()]),
        portrait: Some(Portrait { id: image, view }),
        role: "protagonist".into(),
    };

    let dir = std::env::temp_dir().join("scribeforge-tests").join(format!("characters-{}", std::process::id()));
    std::fs::create_dir_all(&dir).unwrap();
    let path = dir.join("cast.scri");
    write_project_to_path(&p, &path).unwrap();
    let mut back = read_project_from_path(&path).unwrap();
    assert_eq!(back.get(ana).unwrap().character, p.get(ana).unwrap().character);
    assert_eq!(back.assets[&image].bytes, vec![1, 2, 3]);
    assert_eq!(back.assets[&image].mime_type, "image/webp");

    let copy = back.duplicate(ana).unwrap();
    let copied = back.get(copy).unwrap().character.clone().unwrap();
    let copied_image = copied.portrait.unwrap();
    assert_ne!(copied_image.id, image);
    assert_eq!(copied_image.view, view);
    assert_ne!(copied.color, "#3c7cc0");

    back.purge_subtree(ana).unwrap();
    assert!(!back.assets.contains_key(&image));
    assert!(back.assets.contains_key(&copied_image.id));

    let wild = PortraitView { x: f32::NAN, y: 7.0, zoom: 0.0 }.sanitize();
    assert_eq!(wild, PortraitView { x: 0.5, y: 1.0, zoom: 1.0 });
}
