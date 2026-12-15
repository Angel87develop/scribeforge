//! Tests for the relationships between characters or places and for their
//! maps: that the sheets and the map say the same, and what is kept when
//! saving.

use std::collections::HashMap;
use std::path::PathBuf;

use scribeforge_lib::project::document::{DocumentKind, Sheet, SheetRelation};
use scribeforge_lib::project::model::{AssetData, Project};
use scribeforge_lib::relationships::map::{ItemContent, MapArrow, MapItem, Position, Task};
use scribeforge_lib::relationships::{self, About, Relationship};
use scribeforge_lib::storage::{read_project_from_path, write_project_to_path};
use scribeforge_lib::sync::merge;
use scribeforge_lib::templates::build_project_from_template;
use uuid::Uuid;

struct TempFile(PathBuf);

impl TempFile {
    fn new() -> Self {
        Self(std::env::temp_dir().join(format!("sf-map-{}.scri", Uuid::new_v4())))
    }
}

impl Drop for TempFile {
    fn drop(&mut self) {
        let _ = std::fs::remove_file(&self.0);
    }
}

fn save_and_open(p: &Project) -> Project {
    let file = TempFile::new();
    write_project_to_path(p, &file.0).unwrap();
    read_project_from_path(&file.0).unwrap()
}

fn sheet(p: &mut Project, name: &str, kind: &str) -> Uuid {
    let research = p.root_id(DocumentKind::ResearchRoot).unwrap();
    let id = p.create_child(research, DocumentKind::Research, name).unwrap();
    p.get_mut(id).unwrap().sheet = Some(Sheet { kind: kind.into(), ..Default::default() });
    id
}

/// A project with three characters and a place.
fn project() -> (Project, [Uuid; 3], Uuid) {
    let mut p = build_project_from_template("blank/blank", "My Novel".into(), Some("Ana".into())).unwrap();
    let cast = ["Isolde", "Jade", "Kaelis"].map(|n| sheet(&mut p, n, "character"));
    let place = sheet(&mut p, "Castle", "place");
    (p, cast, place)
}

fn say(p: &mut Project, from: Uuid, to: Uuid, label: &str) {
    let relation = SheetRelation { target: to, label: label.into(), ..Default::default() };
    p.get_mut(from).unwrap().sheet.as_mut().unwrap().relations.push(relation);
}

fn relations(p: &Project, id: Uuid) -> &[SheetRelation] {
    &p.get(id).unwrap().sheet.as_ref().unwrap().relations
}

fn between(from: Uuid, to: Uuid, label: &str) -> Relationship {
    Relationship {
        id: Uuid::new_v4(),
        from,
        to,
        label: label.into(),
        back: String::new(),
        mutual: false,
        kind: String::new(),
        color: String::new(),
        line: String::new(),
        note: String::new(),
    }
}

fn item(content: ItemContent) -> MapItem {
    MapItem { id: Uuid::new_v4(), x: -10.5, y: 20.0, width: 200.0, height: 80.0, content }
}

#[test]
fn what_the_sheets_say_is_on_the_map() {
    let (mut p, [isolde, jade, kaelis], castle) = project();
    say(&mut p, isolde, jade, "mother");
    say(&mut p, isolde, castle, "lives in");
    say(&mut p, isolde, jade, "teacher");
    say(&mut p, kaelis, kaelis, "himself");

    let all = relationships::list(&p, &About::Characters);
    let labels: Vec<&str> = all.iter().map(|r| r.label.as_str()).collect();
    assert_eq!(labels, ["mother", "teacher"], "only the ones between two characters");
    assert!(all.iter().all(|r| r.from == isolde && r.to == jade));
    assert_ne!(all[0].id, all[1].id);
    assert_eq!(all, relationships::list(&p, &About::Characters), "the ids are always the same");
    assert_eq!(all, relationships::list(&save_and_open(&p), &About::Characters));
}

#[test]
fn changes_on_the_map_go_to_the_sheets() {
    let (mut p, [isolde, jade, kaelis], castle) = project();
    say(&mut p, isolde, jade, "mother");
    say(&mut p, isolde, castle, "lives in");
    say(&mut p, isolde, kaelis, "rival");
    let quiet = p.get(jade).unwrap().modified_at;

    let mut all = relationships::list(&p, &About::Characters);
    all[0].back = " daughter ".into();
    all[0].mutual = true;
    all[0].kind = "family".into();
    all[0].color = "#AA3311".into();
    all.remove(1);
    all.push(between(isolde, kaelis, "enemy"));
    all.push(between(isolde, castle, "not a character"));
    relationships::replace(&mut p, &About::Characters, &all);

    let now = relations(&p, isolde);
    let labels: Vec<&str> = now.iter().map(|r| r.label.as_str()).collect();
    assert_eq!(labels, ["mother", "lives in", "enemy"]);
    assert_eq!((now[0].back.as_str(), now[0].mutual, now[0].color.as_str()), ("daughter", true, "#aa3311"));
    assert_eq!(now[0].id, all[0].id, "it keeps the id the map used");
    assert!(now[1].id.is_nil(), "the place is as it was");
    assert_eq!(p.get(jade).unwrap().modified_at, quiet);

    // Saving the same again changes nothing.
    let before = p.get(isolde).unwrap().modified_at;
    let same = relationships::list(&p, &About::Characters);
    relationships::replace(&mut p, &About::Characters, &same);
    assert_eq!(p.get(isolde).unwrap().modified_at, before);

    relationships::replace(&mut p, &About::Characters, &[]);
    assert_eq!(relations(&p, isolde).len(), 1);
}

#[test]
fn a_character_in_the_trash_keeps_its_relationships() {
    let (mut p, [isolde, jade, kaelis], _) = project();
    say(&mut p, isolde, jade, "mother");
    say(&mut p, isolde, kaelis, "enemy");
    p.move_to_trash(jade).unwrap();

    let all = relationships::list(&p, &About::Characters);
    assert_eq!(all.len(), 1);
    relationships::replace(&mut p, &About::Characters, &[]);
    assert_eq!(relations(&p, isolde).len(), 1, "the one with Jade stays");

    p.restore_from_trash(jade).unwrap();
    assert_eq!(relationships::list(&p, &About::Characters)[0].label, "mother");
}

#[test]
fn a_copied_character_has_relationships_of_its_own() {
    let (mut p, [isolde, jade, _], _) = project();
    relationships::replace(&mut p, &About::Characters, &[between(isolde, jade, "mother")]);
    let copy = p.duplicate(isolde).unwrap();
    let all = relationships::list(&p, &About::Characters);
    assert_eq!(all.len(), 2);
    assert_ne!(all[0].id, all[1].id);
    assert!(all.iter().any(|r| r.from == copy));
}

#[test]
fn the_map_survives_saving() {
    let (mut p, [isolde, jade, _], castle) = project();
    let picture = Uuid::new_v4();
    let unused = Uuid::new_v4();
    for id in [picture, unused] {
        p.assets.insert(id, AssetData { bytes: vec![1, 2, 3], mime_type: "image/png".into(), filename: "x".into() });
    }
    p.map.characters.insert(isolde, Position { x: 1.5, y: -2.0, hidden: false });
    p.map.characters.insert(jade, Position { x: 0.0, y: 0.0, hidden: true });
    p.map.bends.insert(Uuid::new_v4(), 40.0);
    p.map.items = vec![
        item(ItemContent::Note { text: "history:\nlong ago".into(), color: "#fff3a8".into() }),
        item(ItemContent::Text { text: "Heart Kingdom".into(), color: String::new(), size: 24.0 }),
        item(ItemContent::Quote { text: "Never.".into(), author: "Jade".into(), design: "pull".into() }),
        item(ItemContent::Tasks { title: "To do".into(), tasks: vec![Task { text: "foreshadow".into(), done: true }] }),
        item(ItemContent::Palette { title: "Theme".into(), colors: vec!["#7d0d16".into()] }),
        item(ItemContent::Shape { shape: "ellipse".into(), text: String::new(), color: String::new(), filled: true }),
        item(ItemContent::Image { image: picture }),
        item(ItemContent::Drawing { points: vec![0.0, 0.0, 1.0, 0.5], color: "#000000".into(), size: 3.0 }),
        item(ItemContent::Document { document: castle }),
    ];
    let first = p.map.items[0].id;
    p.map.arrows.push(MapArrow {
        id: Uuid::new_v4(),
        from: first,
        to: isolde,
        label: "about".into(),
        color: String::new(),
        line: "dashed".into(),
        mutual: false,
    });
    p.map.background = "grid".into();
    let map = p.map.clone();
    let mut tidy = map.clone();
    tidy.sanitize();
    assert_eq!(tidy, map, "there is nothing to leave out");

    let p = save_and_open(&p);
    assert_eq!(p.map, map);
    assert!(p.assets.contains_key(&picture));
    assert!(!p.assets.contains_key(&unused));
}

#[test]
fn a_project_without_a_map_has_no_file_for_it() {
    let (p, _, _) = project();
    let file = TempFile::new();
    write_project_to_path(&p, &file.0).unwrap();
    let zip = zip::ZipArchive::new(std::fs::File::open(&file.0).unwrap()).unwrap();
    assert!(zip.file_names().all(|n| !n.contains("relationship")));
}

#[test]
fn deleted_documents_leave_the_map() {
    let (mut p, [isolde, jade, _], castle) = project();
    for id in [isolde, jade] {
        p.map.characters.insert(id, Position::default());
    }
    let card = item(ItemContent::Document { document: castle });
    let note = item(ItemContent::Note { text: "x".into(), color: String::new() });
    let arrow = |from, to| MapArrow {
        id: Uuid::new_v4(),
        from,
        to,
        label: String::new(),
        color: String::new(),
        line: String::new(),
        mutual: false,
    };
    p.map.arrows = vec![arrow(note.id, card.id), arrow(note.id, isolde), arrow(note.id, jade)];
    p.map.items = vec![card, note];

    p.move_to_trash(castle).unwrap();
    assert_eq!(p.map.items.len(), 2, "the Trash is not the end");
    p.purge_subtree(castle).unwrap();
    p.purge_subtree(isolde).unwrap();
    assert_eq!(p.map.items.len(), 1);
    assert_eq!(p.map.characters.keys().collect::<Vec<_>>(), [&jade]);
    assert_eq!(p.map.arrows.len(), 1);
    assert_eq!(p.map.arrows[0].to, jade);
}

#[test]
fn numbers_out_of_range_can_still_be_saved() {
    let (mut p, [isolde, ..], _) = project();
    p.map.characters.insert(isolde, Position { x: f32::INFINITY, y: f32::NAN, hidden: false });
    let mut far = item(ItemContent::Note { text: String::new(), color: String::new() });
    far.x = -1e30;
    far.width = 0.0;
    p.map.items.push(far);
    p.map.sanitize();
    assert_eq!(save_and_open(&p).map, p.map);
}

#[test]
fn a_map_changed_on_the_other_computer_is_taken() {
    let (local, [isolde, ..], _) = project();
    let base = merge::fingerprints(&local);
    let mut remote = local.clone();
    remote.map.characters.insert(isolde, Position { x: 5.0, y: 5.0, hidden: false });

    let merged = merge::apply(&local, &remote, Some(&base), &HashMap::new(), "other");
    assert_eq!(merged.map, remote.map);

    let mut mine = local.clone();
    mine.map.background = "grid".into();
    let merged = merge::apply(&mine, &remote, Some(&base), &HashMap::new(), "other");
    assert_eq!(merged.map, mine.map, "changed on both: this computer's stays");
}

#[test]
fn places_have_a_map_of_their_own() {
    let (mut p, [isolde, jade, _], castle) = project();
    let kingdom = sheet(&mut p, "Heart Kingdom", "place");
    say(&mut p, isolde, jade, "mother");
    say(&mut p, isolde, castle, "lives in");
    say(&mut p, castle, isolde, "home of");
    say(&mut p, kingdom, castle, "contains");

    let all = relationships::list(&p, &About::Places);
    assert_eq!(all.len(), 1, "only the ones between two places");
    assert_eq!((all[0].from, all[0].to, all[0].label.as_str()), (kingdom, castle, "contains"));

    let mut road = between(castle, kingdom, "road");
    road.kind = "route".into();
    relationships::replace(&mut p, &About::Places, &[all[0].clone(), road, between(castle, jade, "not a place")]);
    let labels = |id| relations(&p, id).iter().map(|r| r.label.as_str()).collect::<Vec<_>>();
    assert_eq!(labels(castle), ["home of", "road"]);
    assert_eq!(labels(kingdom), ["contains"]);
    assert_eq!(labels(isolde), ["mother", "lives in"]);
    assert_eq!(relationships::list(&p, &About::Characters).len(), 1, "the other map is as it was");

    // Each map is saved apart, and both keep their pictures.
    let pictures = [Uuid::new_v4(), Uuid::new_v4()];
    for id in pictures {
        p.assets.insert(id, AssetData { bytes: vec![1], mime_type: "image/png".into(), filename: "x".into() });
    }
    p.map.items.push(item(ItemContent::Image { image: pictures[0] }));
    p.place_map.items.push(item(ItemContent::Image { image: pictures[1] }));
    p.place_map.characters.insert(castle, Position { x: 3.0, y: 4.0, hidden: false });
    p.place_map.characters.insert(kingdom, Position { x: 9.0, y: 4.0, hidden: true });
    let mut back = save_and_open(&p);
    assert_eq!((&back.map, &back.place_map), (&p.map, &p.place_map));
    assert!(pictures.iter().all(|id| back.assets.contains_key(id)));
    assert_eq!(relationships::list(&back, &About::Places), relationships::list(&p, &About::Places));

    back.purge_subtree(castle).unwrap();
    assert_eq!(back.place_map.characters.keys().collect::<Vec<_>>(), [&kingdom]);
    assert!(relationships::list(&back, &About::Places).is_empty());
}

#[test]
fn a_place_map_changed_on_the_other_computer_is_taken() {
    let (mut local, [isolde, ..], castle) = project();
    let base = merge::fingerprints(&local);
    let mut remote = local.clone();
    remote.place_map.characters.insert(castle, Position { x: 5.0, y: 5.0, hidden: false });
    local.map.characters.insert(isolde, Position::default());

    let merged = merge::apply(&local, &remote, Some(&base), &HashMap::new(), "other");
    assert_eq!(merged.place_map, remote.place_map);
    assert_eq!(merged.map, local.map, "each map goes its own way");
}
