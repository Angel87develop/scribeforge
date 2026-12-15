//! The maps of the world of the story: the land, what is drawn on it, the
//! places of the book and the journeys of its characters.
//!
//! Saved in `metadata/atlas.json`. The ground of each map (land, water and
//! what grows on them) is a picture among the assets: one grid of cells
//! under another, with three planes in each (see `docs/scri-format.md`).

use std::collections::HashSet;

use serde::{Deserialize, Serialize};
use uuid::Uuid;

#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
pub struct Atlas {
    #[serde(default)]
    pub maps: Vec<WorldMap>,
    /// Ways of travelling. Empty until the user changes the usual ones.
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub modes: Vec<TravelMode>,
    /// The way of travelling of those whose journey is not drawn.
    #[serde(default)]
    pub usual: String,
    #[serde(default)]
    pub calendar: Calendar,
}

/// A point of a map, in its own units.
pub type Point = [f32; 2];

#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
pub struct WorldMap {
    pub id: Uuid,
    #[serde(default)]
    pub name: String,
    /// The place that this map shows from the inside.
    #[serde(default)]
    pub place: Option<Uuid>,
    pub width: f32,
    pub height: f32,
    /// How long the width of the map is in the world of the story.
    #[serde(default)]
    pub across: f32,
    /// "km", "miles", "leagues"…, as written by the user.
    #[serde(default)]
    pub unit: String,
    /// The bytes are in `Project::assets`.
    #[serde(default)]
    pub ground: Option<Uuid>,
    /// A map drawn somewhere else, to use as it is or to trace over it.
    #[serde(default)]
    pub backdrop: Option<Backdrop>,
    #[serde(default)]
    pub look: Look,
    #[serde(default)]
    pub things: Vec<Thing>,
    #[serde(default)]
    pub labels: Vec<Label>,
    #[serde(default)]
    pub lines: Vec<Line>,
    #[serde(default)]
    pub pins: Vec<Pin>,
    #[serde(default)]
    pub journeys: Vec<Journey>,
    /// Pictures of the user that can be stamped on this map.
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub own: Vec<OwnStamp>,
    /// Layers that are not shown.
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub hidden: Vec<String>,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Backdrop {
    pub asset: Uuid,
    #[serde(default = "one")]
    pub opacity: f32,
    /// It is the map itself: the ground is not drawn.
    #[serde(default)]
    pub alone: bool,
}

#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct Look {
    pub style: String,
    /// Decides the grain of the ground.
    pub seed: u32,
    /// Detail added to the coast, from 0 to 1.
    pub rough: f32,
    pub marks: String,
    pub torn: bool,
    pub grid: String,
    /// Between two flat sides of a cell, in map units. Kept for the versions
    /// that do not know `grid_length`.
    pub grid_size: f32,
    /// The same in the world, in the unit of the map; 0 when it has no scale.
    pub grid_length: f32,
    /// The scale bar says how long a cell is.
    pub grid_note: bool,
    pub frame: String,
    pub scale_bar: String,
}

/// Something drawn on the map: a mountain, a wood, a ship…
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Thing {
    pub id: Uuid,
    /// Id of a drawing of the app, or `own:<asset>`.
    pub stamp: String,
    #[serde(default, skip_serializing_if = "is_zero")]
    pub variant: u32,
    pub x: f32,
    pub y: f32,
    pub size: f32,
    #[serde(default, skip_serializing_if = "is_flat")]
    pub turn: f32,
    #[serde(default, skip_serializing_if = "std::ops::Not::not")]
    pub flip: bool,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub color: Option<String>,
    #[serde(default = "one", skip_serializing_if = "is_one")]
    pub opacity: f32,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Label {
    pub id: Uuid,
    pub text: String,
    pub x: f32,
    pub y: f32,
    pub size: f32,
    #[serde(default)]
    pub turn: f32,
    #[serde(default)]
    pub bend: f32,
    #[serde(default)]
    pub spacing: f32,
    #[serde(default)]
    pub font: String,
    #[serde(default)]
    pub color: Option<String>,
    #[serde(default)]
    pub bold: bool,
    #[serde(default)]
    pub italic: bool,
    #[serde(default)]
    pub caps: bool,
}

/// A river, a road, a border… or, closed, a kingdom.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Line {
    pub id: Uuid,
    pub kind: String,
    pub points: Vec<Point>,
    pub width: f32,
    #[serde(default)]
    pub color: Option<String>,
    #[serde(default)]
    pub name: String,
    #[serde(default)]
    pub straight: bool,
}

/// A place of the book.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Pin {
    pub place: Uuid,
    pub x: f32,
    pub y: f32,
    /// Empty for the drawing of its type.
    #[serde(default)]
    pub stamp: String,
    #[serde(default = "one")]
    pub size: f32,
    #[serde(default = "yes")]
    pub label: bool,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct OwnStamp {
    pub asset: Uuid,
    #[serde(default)]
    pub name: String,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Journey {
    pub id: Uuid,
    #[serde(default)]
    pub name: String,
    #[serde(default)]
    pub color: String,
    /// Sheets of the characters that travel.
    #[serde(default)]
    pub who: Vec<Uuid>,
    #[serde(default)]
    pub stops: Vec<Stop>,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Stop {
    pub id: Uuid,
    #[serde(default)]
    pub place: Option<Uuid>,
    pub x: f32,
    pub y: f32,
    /// The event of the timeline that happens there.
    #[serde(default)]
    pub event: Option<Uuid>,
    /// Days spent there before going on.
    #[serde(default)]
    pub wait: f32,
    /// Id of the way of travelling from the stop before.
    #[serde(default)]
    pub by: String,
    /// The road from the stop before, without its ends.
    #[serde(default)]
    pub way: Vec<Point>,
}

/// How far one goes in a day.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TravelMode {
    pub id: String,
    pub name: String,
    pub per_day: f32,
    pub unit: String,
    /// "land", "sea" or "air".
    #[serde(default)]
    pub medium: String,
}

/// What all the maps share.
#[derive(Debug, Clone, Deserialize)]
pub struct TravelRules {
    pub modes: Vec<TravelMode>,
    pub usual: String,
    pub calendar: Calendar,
}

/// How the dates of the story are counted.
#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
pub struct Calendar {
    /// "own" for the one of the book; the one of every day otherwise.
    #[serde(default)]
    pub kind: String,
    #[serde(default)]
    pub months: Vec<Month>,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Month {
    pub name: String,
    pub days: u32,
}

fn one() -> f32 {
    1.0
}
fn yes() -> bool {
    true
}
fn is_one(v: &f32) -> bool {
    *v == 1.0
}
fn is_flat(v: &f32) -> bool {
    *v == 0.0
}
fn is_zero(v: &u32) -> bool {
    *v == 0
}

/// Wider than any screen will show; keeps numbers that can be saved.
const FAR: f32 = 40_000.0;
const MIN_SIDE: f32 = 200.0;
const MAX_SIDE: f32 = 12_000.0;

/// A number that can be written to the file and read back.
fn within(v: &mut f32, lo: f32, hi: f32) {
    *v = if v.is_finite() { v.clamp(lo, hi) } else { lo.max(0.0) };
}

impl WorldMap {
    pub fn sanitize(&mut self) {
        self.name = self.name.trim().to_string();
        self.unit = self.unit.trim().to_string();
        within(&mut self.width, MIN_SIDE, MAX_SIDE);
        within(&mut self.height, MIN_SIDE, MAX_SIDE);
        within(&mut self.across, 0.0, 1e9);
        if let Some(b) = &mut self.backdrop {
            within(&mut b.opacity, 0.0, 1.0);
        }
        within(&mut self.look.rough, 0.0, 1.0);
        within(&mut self.look.grid_size, 0.0, MAX_SIDE);
        within(&mut self.look.grid_length, 0.0, 1e9);
        for t in &mut self.things {
            within(&mut t.x, -FAR, FAR);
            within(&mut t.y, -FAR, FAR);
            within(&mut t.size, 2.0, FAR);
            within(&mut t.turn, -720.0, 720.0);
            within(&mut t.opacity, 0.0, 1.0);
        }
        for l in &mut self.labels {
            within(&mut l.x, -FAR, FAR);
            within(&mut l.y, -FAR, FAR);
            within(&mut l.size, 2.0, 4000.0);
            within(&mut l.turn, -720.0, 720.0);
            within(&mut l.bend, -1.0, 1.0);
            within(&mut l.spacing, -50.0, 1000.0);
        }
        self.labels.retain(|l| !l.text.trim().is_empty());
        for l in &mut self.lines {
            clean_points(&mut l.points);
            within(&mut l.width, 0.5, 400.0);
        }
        self.lines.retain(|l| l.points.len() > if l.kind == "region" { 2 } else { 1 });
        let mut seen = HashSet::new();
        self.pins.retain(|p| seen.insert(p.place));
        for p in &mut self.pins {
            within(&mut p.x, -FAR, FAR);
            within(&mut p.y, -FAR, FAR);
            within(&mut p.size, 0.05, 40.0);
        }
        for s in self.journeys.iter_mut().flat_map(|j| &mut j.stops) {
            within(&mut s.x, -FAR, FAR);
            within(&mut s.y, -FAR, FAR);
            within(&mut s.wait, 0.0, 1e6);
            clean_points(&mut s.way);
        }
    }

    /// Ids of the pictures that the map uses.
    pub fn image_ids(&self) -> impl Iterator<Item = Uuid> + '_ {
        let back = self.backdrop.iter().map(|b| b.asset);
        self.ground.iter().copied().chain(back).chain(self.own.iter().map(|o| o.asset))
    }
}

fn clean_points(points: &mut Vec<Point>) {
    points.retain(|p| p.iter().all(|v| v.is_finite()));
    points.iter_mut().flatten().for_each(|v| *v = v.clamp(-FAR, FAR));
}

impl Atlas {
    pub fn is_empty(&self) -> bool {
        *self == Self::default()
    }

    pub fn image_ids(&self) -> impl Iterator<Item = Uuid> + '_ {
        self.maps.iter().flat_map(|m| m.image_ids())
    }

    /// Keep a map: in its place if it was there, or at the end. Returns the
    /// one it replaces.
    pub fn put(&mut self, map: WorldMap) -> Option<WorldMap> {
        match self.maps.iter_mut().find(|m| m.id == map.id) {
            Some(old) => Some(std::mem::replace(old, map)),
            None => {
                self.maps.push(map);
                None
            }
        }
    }

    /// Take deleted places and characters off the maps.
    pub fn forget(&mut self, documents: &[Uuid]) {
        let gone = |id: &Option<Uuid>| id.is_some_and(|id| documents.contains(&id));
        for map in &mut self.maps {
            if gone(&map.place) {
                map.place = None;
            }
            map.pins.retain(|p| !documents.contains(&p.place));
            for journey in &mut map.journeys {
                journey.who.retain(|w| !documents.contains(w));
                for stop in &mut journey.stops {
                    // The point of the road stays.
                    if gone(&stop.place) {
                        stop.place = None;
                    }
                }
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn map() -> WorldMap {
        WorldMap { id: Uuid::new_v4(), width: 4000.0, height: 3000.0, ..Default::default() }
    }

    #[test]
    fn keeps_only_what_can_be_drawn() {
        let mut m = map();
        m.lines.push(Line { id: Uuid::new_v4(), kind: "river".into(), points: vec![[1.0, 2.0]], width: 4.0, color: None, name: String::new(), straight: false });
        m.lines.push(Line { id: Uuid::new_v4(), kind: "road".into(), points: vec![[1.0, 2.0], [f32::NAN, 0.0], [9e9, 5.0]], width: f32::INFINITY, color: None, name: String::new(), straight: false });
        let place = Uuid::new_v4();
        for x in [1.0, 2.0] {
            m.pins.push(Pin { place, x, y: 0.0, stamp: String::new(), size: 1.0, label: true });
        }
        m.sanitize();
        assert_eq!(m.lines.len(), 1);
        assert_eq!(m.lines[0].points, vec![[1.0, 2.0], [FAR, 5.0]]);
        assert!(m.lines[0].width.is_finite());
        assert_eq!(m.pins.len(), 1);
    }

    #[test]
    fn forgets_places_and_people() {
        let (place, person) = (Uuid::new_v4(), Uuid::new_v4());
        let mut m = map();
        m.place = Some(place);
        m.pins.push(Pin { place, x: 1.0, y: 1.0, stamp: String::new(), size: 1.0, label: true });
        let stop = Stop { id: Uuid::new_v4(), place: Some(place), x: 1.0, y: 1.0, event: None, wait: 0.0, by: String::new(), way: vec![] };
        m.journeys.push(Journey { id: Uuid::new_v4(), name: String::new(), color: String::new(), who: vec![person], stops: vec![stop] });
        let mut atlas = Atlas { maps: vec![m], ..Default::default() };
        atlas.forget(&[place, person]);
        let m = &atlas.maps[0];
        assert!(m.place.is_none() && m.pins.is_empty() && m.journeys[0].who.is_empty());
        assert_eq!(m.journeys[0].stops.len(), 1);
        assert!(m.journeys[0].stops[0].place.is_none());
    }

    #[test]
    fn a_plain_thing_takes_little_room() {
        let t = Thing { id: Uuid::nil(), stamp: "oak".into(), variant: 0, x: 1.0, y: 2.0, size: 50.0, turn: 0.0, flip: false, color: None, opacity: 1.0 };
        let text = serde_json::to_string(&t).unwrap();
        assert!(!text.contains("opacity") && !text.contains("flip"));
        assert_eq!(serde_json::from_str::<Thing>(&text).unwrap(), t);
    }
}
