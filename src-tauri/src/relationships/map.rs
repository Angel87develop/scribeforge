//! The map of the characters, or of the places: where each one is on it, and
//! the notes, pictures, quotes… pinned around them. Positions are in CSS
//! pixels at 100 % zoom and have no limits in any direction.
//!
//! Saved in `metadata/relationship-map.json` and `metadata/place-map.json`.

use std::collections::{BTreeMap, HashSet};

use serde::{Deserialize, Serialize};
use uuid::Uuid;

/// Farther than anybody will scroll; keeps numbers that can be saved.
const FAR: f32 = 200_000.0;
const MIN_SIZE: f32 = 4.0;
const MAX_SIZE: f32 = 20_000.0;

#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
pub struct RelationshipMap {
    /// The cards that have a position; the others get one when the map opens.
    /// On the map of places they are places: the name is the one this had in
    /// the project file when characters were the only ones with a map.
    #[serde(default)]
    pub characters: BTreeMap<Uuid, Position>,
    /// How far from the straight line the middle of a relationship or arrow
    /// is, when the user moved it.
    #[serde(default)]
    pub bends: BTreeMap<Uuid, f32>,
    /// From the one at the back to the one at the front.
    #[serde(default)]
    pub items: Vec<MapItem>,
    /// Arrows with an item at one end at least.
    #[serde(default)]
    pub arrows: Vec<MapArrow>,
    /// Look of the background; empty for the first one.
    #[serde(default, skip_serializing_if = "String::is_empty")]
    pub background: String,
}

/// Top left corner of a card.
#[derive(Debug, Clone, Copy, Default, PartialEq, Serialize, Deserialize)]
pub struct Position {
    pub x: f32,
    pub y: f32,
    #[serde(default, skip_serializing_if = "std::ops::Not::not")]
    pub hidden: bool,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct MapItem {
    pub id: Uuid,
    pub x: f32,
    pub y: f32,
    pub width: f32,
    pub height: f32,
    #[serde(flatten)]
    pub content: ItemContent,
}

/// Colours are CSS hex; empty for the default of each kind.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(tag = "kind", rename_all = "snake_case")]
pub enum ItemContent {
    Note {
        #[serde(default)]
        text: String,
        #[serde(default)]
        color: String,
    },
    Text {
        #[serde(default)]
        text: String,
        #[serde(default)]
        color: String,
        /// In pixels.
        #[serde(default)]
        size: f32,
    },
    Quote {
        #[serde(default)]
        text: String,
        #[serde(default)]
        author: String,
        /// Id of a style of quote, as in the text.
        #[serde(default)]
        design: String,
    },
    Tasks {
        #[serde(default)]
        title: String,
        #[serde(default)]
        tasks: Vec<Task>,
    },
    Palette {
        #[serde(default)]
        title: String,
        #[serde(default)]
        colors: Vec<String>,
    },
    Shape {
        #[serde(default)]
        shape: String,
        #[serde(default)]
        text: String,
        #[serde(default)]
        color: String,
        #[serde(default)]
        filled: bool,
    },
    /// The bytes are in `Project::assets`.
    Image { image: Uuid },
    /// A stroke of the pen: x and y of each point, as fractions of the size.
    Drawing {
        #[serde(default)]
        points: Vec<f32>,
        #[serde(default)]
        color: String,
        #[serde(default)]
        size: f32,
    },
    /// A chapter, a note or any other document of the binder.
    Document { document: Uuid },
}

#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
pub struct Task {
    #[serde(default)]
    pub text: String,
    #[serde(default)]
    pub done: bool,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct MapArrow {
    pub id: Uuid,
    /// A card or an item.
    pub from: Uuid,
    pub to: Uuid,
    #[serde(default)]
    pub label: String,
    #[serde(default)]
    pub color: String,
    /// "dashed" or "dotted"; empty for a solid line.
    #[serde(default)]
    pub line: String,
    /// A point at both ends.
    #[serde(default)]
    pub mutual: bool,
}

/// A number that can be written to the file and read back.
fn within(v: f32, lo: f32, hi: f32) -> f32 {
    if v.is_finite() { v.clamp(lo, hi) } else { lo.max(0.0) }
}

impl RelationshipMap {
    pub fn is_empty(&self) -> bool {
        *self == Self::default()
    }

    /// Leave out what cannot be drawn: numbers out of range and arrows with
    /// an end that is not there.
    pub fn sanitize(&mut self) {
        for p in self.characters.values_mut() {
            p.x = within(p.x, -FAR, FAR);
            p.y = within(p.y, -FAR, FAR);
        }
        for b in self.bends.values_mut() {
            *b = within(*b, -FAR, FAR);
        }
        for i in &mut self.items {
            i.x = within(i.x, -FAR, FAR);
            i.y = within(i.y, -FAR, FAR);
            i.width = within(i.width, MIN_SIZE, MAX_SIZE);
            i.height = within(i.height, MIN_SIZE, MAX_SIZE);
            match &mut i.content {
                ItemContent::Text { size, .. } => *size = within(*size, 0.0, 400.0),
                ItemContent::Drawing { points, size, .. } => {
                    *size = within(*size, 0.0, 100.0);
                    points.iter_mut().for_each(|p| *p = within(*p, 0.0, 1.0));
                }
                _ => {}
            }
        }
        let ends: HashSet<Uuid> = self.characters.keys().copied().chain(self.items.iter().map(|i| i.id)).collect();
        self.arrows.retain(|a| a.from != a.to && ends.contains(&a.from) && ends.contains(&a.to));
    }

    /// Ids of the pictures on the map.
    pub fn image_ids(&self) -> impl Iterator<Item = Uuid> + '_ {
        self.items.iter().filter_map(|i| match i.content {
            ItemContent::Image { image } => Some(image),
            _ => None,
        })
    }

    /// Take deleted documents off the map.
    pub fn forget(&mut self, documents: &[Uuid]) {
        self.characters.retain(|id, _| !documents.contains(id));
        self.items.retain(|i| !matches!(&i.content, ItemContent::Document { document } if documents.contains(document)));
        self.sanitize();
    }
}
