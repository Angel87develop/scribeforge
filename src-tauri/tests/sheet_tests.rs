//! Tests for the sheets of the types that the user makes: their fields, their
//! maps, saving, duplicating and merging with another computer.

use std::collections::HashMap;
use std::path::PathBuf;

use scribeforge_lib::project::document::{DocumentKind, Portrait, PortraitView, Sheet, SheetField, SheetLook, SheetRelation};
use scribeforge_lib::project::model::{AssetData, Project};
use scribeforge_lib::relationships::map::Position;
use scribeforge_lib::relationships::{self, About};
use scribeforge_lib::sheets::{self, FieldSpec, SheetType, OTHER_SHEET};
use scribeforge_lib::storage::{read_project_from_path, write_project_to_path};
use scribeforge_lib::sync::merge;
use scribeforge_lib::templates::build_project_from_template;
use uuid::Uuid;

fn field(label: &str, value: &str) -> SheetField {
    SheetField { label: label.into(), value: value.into() }
}

fn spec(label: &str) -> FieldSpec {
    FieldSpec { label: label.into(), ..Default::default() }
}

fn faction(fields: Vec<FieldSpec>) -> SheetType {
    SheetType { id: "t-faction".into(), name: "Faction".into(), plural: "Factions".into(), icon: "banner".into(), color: "#8b3fb0".into(), fields }
}

fn sheet(p: &mut Project, name: &str, kind: &str, fields: Vec<SheetField>) -> Uuid {
    let research = p.root_id(DocumentKind::ResearchRoot).unwrap();
    let id = p.create_child(research, DocumentKind::Research, name).unwrap();
    let n = p.documents.len() as i64;
    let d = p.get_mut(id).unwrap();
    d.sheet = Some(Sheet { kind: kind.into(), fields, ..Default::default() });
    d.created_at += chrono::Duration::seconds(n);
    id
}

fn relate(p: &mut Project, from: Uuid, to: Uuid, label: &str) {
    let relation = SheetRelation { target: to, label: label.into(), ..Default::default() };
    p.get_mut(from).unwrap().sheet.as_mut().unwrap().relations.push(relation);
}

fn fresh() -> Project {
    build_project_from_template("blank/blank", "World".into(), None).unwrap()
}

fn labels(p: &Project, id: Uuid) -> Vec<&str> {
    p.get(id).unwrap().sheet.as_ref().unwrap().fields.iter().map(|f| f.label.as_str()).collect()
}

struct TempFile(PathBuf);

impl TempFile {
    fn new() -> Self {
        Self(std::env::temp_dir().join(format!("sf-sheets-{}.scri", Uuid::new_v4())))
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

#[test]
fn the_sheets_follow_the_fields_of_their_type() {
    let mut p = fresh();
    sheets::put(&mut p, faction(vec![spec("Leader"), spec("Motto"), spec("Seat")]), &[], &[]).unwrap();
    let guild = sheet(&mut p, "Guild", "t-faction", vec![field("Leader", "Vera"), field("Motto", ""), field("Seat", "Harbour"), field("Mine", "")]);
    let other = sheet(&mut p, "Elena", "character", vec![field("Leader", "")]);

    // "Leader" has another name, "Motto" and "Seat" are gone and "Members" is new.
    let now = faction(vec![spec("Who rules"), spec("Members"), spec("  "), spec("members")]);
    sheets::put(&mut p, now, &[("Leader".into(), "Who rules".into())], &["Motto".into(), "Seat".into()]).unwrap();

    assert_eq!(labels(&p, guild), ["Who rules", "Members", "Seat", "Mine"], "what is written is never lost");
    assert_eq!(p.get(guild).unwrap().sheet.as_ref().unwrap().fields[0].value, "Vera");
    assert_eq!(labels(&p, other), ["Leader"]);
    assert_eq!(p.sheet_types.types.len(), 1);
    assert_eq!(p.sheet_types.types[0].fields.len(), 2, "no blank or repeated fields");

    assert!(sheets::put(&mut p, SheetType { color: "red".into(), ..faction(vec![]) }, &[], &[]).is_err());
    assert!(sheets::put(&mut p, SheetType { name: " ".into(), ..faction(vec![]) }, &[], &[]).is_err());
    // Only the fields of the characters can be changed.
    sheets::put(&mut p, SheetType { id: "character".into(), fields: vec![spec("Blood")], ..Default::default() }, &[], &[]).unwrap();
    assert_eq!(labels(&p, other), ["Blood", "Leader"]);
}

#[test]
fn a_type_and_its_map_are_kept_in_the_project() {
    let mut p = fresh();
    sheets::put(&mut p, faction(vec![spec("Leader")]), &[], &[]).unwrap();
    let guild = sheet(&mut p, "Guild", "t-faction", vec![]);
    let order = sheet(&mut p, "Order", "t-faction", vec![]);
    let elena = sheet(&mut p, "Elena", "character", vec![]);
    relate(&mut p, guild, order, "at war");
    relate(&mut p, elena, guild, "spy of");
    let of = About::Type("t-faction".into());
    p.map_of_mut(&of).characters.insert(guild, Position { x: 7.0, y: 8.0, hidden: false });
    p.map_of_mut(&About::Everything).characters.insert(elena, Position { x: 1.0, y: 2.0, hidden: false });

    let back = save_and_open(&p);
    assert_eq!(back.sheet_types, p.sheet_types);
    assert_eq!(relationships::list(&back, &of).iter().map(|r| r.label.as_str()).collect::<Vec<_>>(), ["at war"]);
    assert_eq!(relationships::list(&back, &About::Everything).len(), 2, "between sheets of any kind");
    assert!(relationships::list(&back, &About::Characters).is_empty());
    let list = sheets::list(&back);
    assert_eq!(list.iter().map(|s| (s.name.as_str(), s.relations)).collect::<Vec<_>>(), [("Guild", 2), ("Order", 1), ("Elena", 1)]);
    assert!(list[0].color.is_empty() && !list[2].color.is_empty());

    // The name of each map is the one that the interface uses.
    for (about, name) in [(of, "\"type:t-faction\""), (About::Everything, "\"everything\""), (About::Places, "\"places\"")] {
        assert_eq!(serde_json::to_string(&about).unwrap(), name);
        assert_eq!(serde_json::from_str::<About>(name).unwrap(), about);
    }
    assert!(serde_json::from_str::<About>("\"type:\"").is_err());

    // Without the type, its sheets stay.
    let mut back = back;
    sheets::remove(&mut back, "t-faction");
    assert_eq!(back.get(guild).unwrap().sheet.as_ref().unwrap().kind, OTHER_SHEET);
    assert!(back.sheet_types.types.is_empty() && !back.sheet_types.maps.contains_key("t-faction"));
}

#[test]
fn the_picture_of_a_sheet_is_copied_and_purged_with_it() {
    let mut p = fresh();
    let sword = sheet(&mut p, "Sword", "t-object", vec![]);
    let image = Uuid::new_v4();
    p.assets.insert(image, AssetData { bytes: vec![1, 2, 3], mime_type: "image/png".into(), filename: "portrait".into() });
    let view = PortraitView { x: 0.2, y: 0.3, zoom: 2.0 };
    p.get_mut(sword).unwrap().look = Some(SheetLook { color: "#a3672f".into(), picture: Some(Portrait { id: image, view }) });

    let mut back = save_and_open(&p);
    assert_eq!(back.get(sword).unwrap().look, p.get(sword).unwrap().look);
    let copy = back.duplicate(sword).unwrap();
    let look = back.get(copy).unwrap().look.clone().unwrap();
    assert_eq!(look.color, "#a3672f");
    assert_ne!(look.picture.unwrap().id, image);

    back.map_of_mut(&About::Type("t-object".into())).characters.insert(sword, Position::default());
    back.purge_subtree(sword).unwrap();
    assert!(!back.assets.contains_key(&image) && back.assets.contains_key(&look.picture.unwrap().id));
    assert!(back.map_of(&About::Type("t-object".into())).characters.is_empty());
}

#[test]
fn types_made_on_the_other_computer_arrive_with_their_sheets() {
    let mut base = fresh();
    sheets::put(&mut base, faction(vec![]), &[], &[]).unwrap();
    let before = merge::fingerprints(&base);

    let mut remote = base.clone();
    sheets::put(&mut remote, SheetType { id: "t-object".into(), name: "Object".into(), color: "#a3672f".into(), ..Default::default() }, &[], &[]).unwrap();
    let sword = sheet(&mut remote, "Sword", "t-object", vec![]);
    remote.map_of_mut(&About::Type("t-object".into())).characters.insert(sword, Position { x: 5.0, y: 5.0, hidden: false });

    // Only the other one changed: as it has it.
    let merged = merge::apply(&base, &remote, Some(&before), &HashMap::new(), "other");
    assert_eq!(merged.sheet_types, remote.sheet_types);

    // Both did: this one keeps its own, and the type of the sheet that comes.
    let mut local = base.clone();
    sheets::put(&mut local, SheetType { name: "Side".into(), ..faction(vec![]) }, &[], &[]).unwrap();
    let merged = merge::apply(&local, &remote, Some(&before), &HashMap::new(), "other");
    assert_eq!(merged.sheet_types.types.iter().map(|t| t.name.as_str()).collect::<Vec<_>>(), ["Side", "Object"]);
}
