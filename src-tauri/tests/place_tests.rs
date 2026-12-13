//! Tests for places: which documents are places, their colours, and their
//! pictures through saving, duplicating and purging.

use scribeforge_lib::places;
use scribeforge_lib::project::document::{DocumentKind, PlaceProfile, Portrait, PortraitView, Sheet};
use scribeforge_lib::project::model::{AssetData, Project};
use scribeforge_lib::storage::{read_project_from_path, write_project_to_path};
use scribeforge_lib::templates::build_project_from_template;
use uuid::Uuid;

fn sheet(p: &mut Project, name: &str, kind: &str) -> Uuid {
    let research = p.root_id(DocumentKind::ResearchRoot).unwrap();
    let id = p.create_child(research, DocumentKind::Research, name).unwrap();
    let n = p.documents.len() as i64;
    let d = p.get_mut(id).unwrap();
    d.sheet = Some(Sheet { kind: kind.into(), ..Default::default() });
    // Distinct creation times, in the order they are added.
    d.created_at += chrono::Duration::seconds(n);
    id
}

fn profile(p: &mut Project, id: Uuid) -> &mut PlaceProfile {
    p.get_mut(id).unwrap().place.get_or_insert_with(Default::default)
}

fn fresh() -> Project {
    build_project_from_template("blank/blank", "World".into(), None).unwrap()
}

#[test]
fn places_are_the_place_sheets() {
    let mut p = fresh();
    let harbour = sheet(&mut p, "Harbour", "place");
    sheet(&mut p, "Elena", "character");
    let tower = sheet(&mut p, "Tower", "place");
    let gone = sheet(&mut p, "Ruins", "place");
    p.move_to_trash(gone).unwrap();

    let list = places::list(&p);
    assert_eq!(list.iter().map(|x| x.id).collect::<Vec<_>>(), [harbour, tower]);
    assert_eq!(list[0].name, "Harbour");
    assert_ne!(list[0].color, list[1].color);
    assert!(list[0].picture.is_none() && list[0].kind.is_empty());

    // A colour that was given stays when the others go.
    places::fix_color(&mut p, tower);
    let before = places::list(&p)[1].color.clone();
    p.move_to_trash(harbour).unwrap();
    assert_eq!(places::list(&p)[0].color, before);

    // Nor does it touch what is not a place.
    let elena = p.documents.values().find(|d| d.title == "Elena").unwrap().id;
    places::fix_color(&mut p, elena);
    assert!(p.get(elena).unwrap().place.is_none());
}

#[test]
fn pictures_travel_with_the_place() {
    let mut p = fresh();
    let tower = sheet(&mut p, "Tower", "place");
    let image = Uuid::new_v4();
    let view = PortraitView { x: 0.4, y: 0.3, zoom: 1.5 };
    p.assets.insert(image, AssetData { bytes: vec![1, 2, 3], mime_type: "image/png".into(), filename: "x".into() });
    *profile(&mut p, tower) =
        PlaceProfile { color: "#3c7cc0".into(), picture: Some(Portrait { id: image, view }), kind: "castle".into() };

    let dir = std::env::temp_dir().join(format!("sf-place-{}.scri", Uuid::new_v4()));
    write_project_to_path(&p, &dir).unwrap();
    let back = read_project_from_path(&dir);
    std::fs::remove_file(&dir).unwrap();
    let mut back = back.unwrap();
    assert_eq!(back.get(tower).unwrap().place, p.get(tower).unwrap().place);
    assert_eq!(back.assets[&image].bytes, vec![1, 2, 3]);

    let copy = back.duplicate(tower).unwrap();
    let copied = back.get(copy).unwrap().place.clone().unwrap();
    let copied_image = copied.picture.unwrap();
    assert_ne!(copied_image.id, image);
    assert_eq!(copied_image.view, view);
    assert_eq!(copied.kind, "castle");
    assert_ne!(copied.color, "#3c7cc0");

    back.purge_subtree(tower).unwrap();
    assert!(!back.assets.contains_key(&image));
    assert!(back.assets.contains_key(&copied_image.id));
}
