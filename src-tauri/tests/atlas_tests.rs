//! The maps of the world in the project file: they are read back as they
//! were, their pictures stay while they are used, and what is deleted from
//! the book leaves them.

use scribeforge_lib::atlas::{Backdrop, Journey, Pin, Stop, WorldMap};
use scribeforge_lib::project::document::DocumentKind;
use scribeforge_lib::project::manifest::Manifest;
use scribeforge_lib::project::model::{AssetData, Project};
use scribeforge_lib::storage::{read_project_from_path, write_project_to_path};
use uuid::Uuid;

fn picture(p: &mut Project) -> Uuid {
    let id = Uuid::new_v4();
    let bytes = vec![0x89, b'P', b'N', b'G', 0x0D, 0x0A, 0x1A, 0x0A, 0, 1, 2];
    p.assets.insert(id, AssetData { bytes, mime_type: "image/png".into(), filename: "ground".into() });
    id
}

#[test]
fn maps_are_saved_with_their_pictures() {
    let dir = std::env::temp_dir().join(format!("scribeforge-atlas-{}", Uuid::new_v4()));
    std::fs::create_dir_all(&dir).unwrap();
    let path = dir.join("world.scri");
    let mut p = Project::new(Manifest::new("World".into(), None, "blank".into(), "x".into()));
    let research = p.root_id(DocumentKind::ResearchRoot).unwrap();
    let harbour = p.create_child(research, DocumentKind::Research, "Harbour").unwrap();
    let ground = picture(&mut p);
    let backdrop = picture(&mut p);
    let lost = picture(&mut p);
    p.atlas.put(WorldMap {
        id: Uuid::new_v4(),
        name: "The sea".into(),
        width: 4000.0,
        height: 3000.0,
        ground: Some(ground),
        backdrop: Some(Backdrop { asset: backdrop, opacity: 0.5, alone: false }),
        pins: vec![Pin { place: harbour, x: 10.0, y: 20.0, stamp: String::new(), size: 1.0, label: true }],
        journeys: vec![Journey {
            id: Uuid::new_v4(),
            name: "Home".into(),
            color: "#aa3322".into(),
            who: vec![],
            stops: vec![Stop { id: Uuid::new_v4(), place: Some(harbour), x: 10.0, y: 20.0, event: None, wait: 1.5, by: "foot".into(), way: vec![[1.0, 2.0]] }],
        }],
        ..Default::default()
    });

    write_project_to_path(&p, &path).unwrap();
    let mut r = read_project_from_path(&path).unwrap();
    assert_eq!(r.atlas, p.atlas);
    assert!(r.assets.contains_key(&ground) && r.assets.contains_key(&backdrop));
    // Nothing uses it.
    assert!(!r.assets.contains_key(&lost));

    r.move_to_trash(harbour).unwrap();
    assert_eq!(r.atlas.maps[0].pins.len(), 1);
    r.purge_subtree(harbour).unwrap();
    assert!(r.atlas.maps[0].pins.is_empty());
    assert_eq!(r.atlas.maps[0].journeys[0].stops[0].place, None);
    std::fs::remove_dir_all(&dir).ok();
}

/// The length of the cells in the world is kept; a map written before it
/// existed is read without it.
#[test]
fn cells_keep_their_length_in_the_world() {
    let old: WorldMap = serde_json::from_value(serde_json::json!({
        "id": Uuid::new_v4(), "name": "Old", "width": 4000.0, "height": 3000.0, "across": 300.0, "unit": "mi",
        "look": { "grid": "hex", "gridSize": 40.0 }
    }))
    .unwrap();
    assert_eq!((old.look.grid_length, old.look.grid_note), (0.0, false));

    let mut map = old.clone();
    map.look.grid_length = 3.0;
    map.look.grid_note = true;
    let text = serde_json::to_value(&map).unwrap();
    assert_eq!(text["look"]["gridLength"], 3.0);
    assert_eq!(text["look"]["gridSize"], 40.0);
    let back: WorldMap = serde_json::from_value(text).unwrap();
    assert_eq!(back, map);
}
