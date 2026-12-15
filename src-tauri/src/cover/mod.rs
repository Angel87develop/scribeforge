//! The cover of the book: the front, the spine, the back and the flaps, as
//! one sheet that goes around its pages.
//!
//! Saved in `metadata/cover.json`. The interface draws it (see
//! `src/features/Cover/`); here are the design that is kept and the file for
//! the printer (`pdf`). Everything is in millimetres, from the middle of the
//! part of the cover where it is, so a spine that grows with the pages moves
//! nothing out of its place.

mod pdf;

pub use pdf::{write as write_pdf, Mark, Printed};

use serde::{Deserialize, Serialize};
use uuid::Uuid;

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct Cover {
    /// The design it was started from.
    pub design: String,
    /// Size of the page when it was drawn. With another one, the interface
    /// fits everything to it.
    pub width: f32,
    pub height: f32,
    /// "white", "cream", "coated", or "own" with its thickness.
    pub paper: String,
    /// How thick 100 pages are, for a paper of one's own.
    pub thickness: f32,
    /// Instead of the pages that the book has.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub pages: Option<u32>,
    /// What is printed beyond the cut on each side.
    pub bleed: f32,
    /// Width of the flaps; 0 without them.
    pub flaps: f32,
    /// The spine is read upwards, as in Spain and France.
    pub spine_up: bool,
    /// Lines that show the printer where to cut and fold.
    pub marks: bool,
    pub ground: Ground,
    pub items: Vec<Item>,
    /// The front as a picture (JPEG), for the e-book. The interface stores it
    /// each time that the cover changes.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub front: Option<Uuid>,
}

impl Default for Cover {
    fn default() -> Self {
        Cover {
            design: String::new(),
            width: 148.0,
            height: 210.0,
            paper: "cream".into(),
            thickness: 6.35,
            pages: None,
            bleed: 3.0,
            flaps: 0.0,
            spine_up: false,
            marks: false,
            ground: Ground::default(),
            items: Vec::new(),
            front: None,
        }
    }
}

/// What is behind everything else.
#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct Ground {
    /// A drawing of the app; empty for a plain colour.
    pub art: String,
    pub colors: Vec<String>,
    /// Decides the shapes of the drawing.
    pub seed: u32,
    /// The size of its shapes, around 1.
    pub scale: f32,
    /// How much paper grain it has, from 0 to 1.
    pub grain: f32,
    /// The drawing is only on the front; the rest has the first colour.
    #[serde(skip_serializing_if = "std::ops::Not::not")]
    pub front_only: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub picture: Option<Picture>,
}

/// A picture that fills its box.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Picture {
    /// The bytes are in `Project::assets`.
    pub asset: Uuid,
    /// How much bigger than what is needed to fill, from 1.
    #[serde(default = "one")]
    pub zoom: f32,
    /// What part is seen, from -1 to 1.
    #[serde(default)]
    pub dx: f32,
    #[serde(default)]
    pub dy: f32,
    /// "", "gray" or "two": with the first two colours of the cover.
    #[serde(default, skip_serializing_if = "String::is_empty")]
    pub tone: String,
    /// How much of the first colour is over it, from 0 to 1.
    #[serde(default, skip_serializing_if = "is_zero")]
    pub shade: f32,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Item {
    pub id: Uuid,
    /// "front", "spine", "back", "flapFront" or "flapBack".
    pub panel: String,
    /// Its middle, from the middle of the panel.
    pub x: f32,
    pub y: f32,
    pub w: f32,
    pub h: f32,
    /// In degrees.
    #[serde(default, skip_serializing_if = "is_zero")]
    pub turn: f32,
    #[serde(default = "one", skip_serializing_if = "is_one")]
    pub opacity: f32,
    /// A colour, or "gold", "silver" or "copper".
    #[serde(default)]
    pub color: String,
    #[serde(default, skip_serializing_if = "std::ops::Not::not")]
    pub locked: bool,
    /// Added by the user: it stays when another design is chosen.
    #[serde(default, skip_serializing_if = "std::ops::Not::not")]
    pub own: bool,
    #[serde(flatten)]
    pub what: What,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(tag = "kind", rename_all = "lowercase")]
pub enum What {
    Text(Text),
    Picture(Picture),
    Shape(Shape),
    Barcode(Barcode),
}

#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
#[serde(default)]
pub struct Text {
    pub text: String,
    /// What it says, for another design to take it: "title", "subtitle",
    /// "author", "blurb"… An empty title or author is the one of the book;
    /// any other is not printed until it is written.
    #[serde(skip_serializing_if = "String::is_empty")]
    pub field: String,
    pub font: String,
    /// In points; the biggest one when it shrinks to its box.
    pub size: f32,
    #[serde(skip_serializing_if = "std::ops::Not::not")]
    pub bold: bool,
    #[serde(skip_serializing_if = "std::ops::Not::not")]
    pub italic: bool,
    #[serde(skip_serializing_if = "std::ops::Not::not")]
    pub caps: bool,
    /// "left", "center", "right" or "justify".
    pub align: String,
    /// "top", "middle" or "bottom" of the box.
    pub valign: String,
    /// Between lines, in sizes.
    pub leading: f32,
    /// Between letters, in hundredths of the size.
    pub spacing: f32,
    /// "fit": smaller if it does not fit. "fill": each line as wide as the
    /// box. "fixed": always its size.
    pub fit: String,
    /// From 0 to 1.
    #[serde(skip_serializing_if = "is_zero")]
    pub shadow: f32,
}

#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
#[serde(default)]
pub struct Shape {
    /// "box", "round", "line", "frame", "double", "corners", or
    /// `ornament:<id>` for a drawing of the scene breaks.
    pub shape: String,
    /// Width of the line, in millimetres; 0 for a full shape.
    #[serde(skip_serializing_if = "is_zero")]
    pub line: f32,
    /// Radius of the corners.
    #[serde(skip_serializing_if = "is_zero")]
    pub radius: f32,
}

#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
#[serde(default)]
pub struct Barcode {
    /// As it was written: with its dashes or without them.
    pub isbn: String,
}

impl Cover {
    /// The pictures it uses, and the one of its front.
    pub fn image_ids(&self) -> impl Iterator<Item = Uuid> + '_ {
        let items = self.items.iter().filter_map(|i| match &i.what {
            What::Picture(p) => Some(p.asset),
            _ => None,
        });
        items.chain(self.ground.picture.iter().map(|p| p.asset)).chain(self.front)
    }

    /// Numbers that a file edited by hand, or a mistake, could not give.
    pub fn sanitize(&mut self) {
        let tidy = |v: &mut f32, lo: f32, hi: f32, usual: f32| *v = if v.is_finite() { v.clamp(lo, hi) } else { usual };
        tidy(&mut self.width, 50.0, 600.0, 148.0);
        tidy(&mut self.height, 50.0, 600.0, 210.0);
        tidy(&mut self.thickness, 1.0, 40.0, 6.35);
        tidy(&mut self.bleed, 0.0, 20.0, 3.0);
        tidy(&mut self.flaps, 0.0, 200.0, 0.0);
        tidy(&mut self.ground.scale, 0.2, 5.0, 1.0);
        tidy(&mut self.ground.grain, 0.0, 1.0, 0.0);
        self.pages = self.pages.map(|p| p.clamp(1, 5000));
        self.items.truncate(400);
        for item in &mut self.items {
            for v in [&mut item.x, &mut item.y] {
                tidy(v, -2000.0, 2000.0, 0.0);
            }
            for v in [&mut item.w, &mut item.h] {
                tidy(v, 0.1, 3000.0, 20.0);
            }
            tidy(&mut item.turn, -360.0, 360.0, 0.0);
            tidy(&mut item.opacity, 0.0, 1.0, 1.0);
            if let What::Text(text) = &mut item.what {
                tidy(&mut text.size, 2.0, 600.0, 12.0);
                tidy(&mut text.leading, 0.5, 4.0, 1.2);
                tidy(&mut text.spacing, -20.0, 200.0, 0.0);
            }
        }
    }
}

fn one() -> f32 {
    1.0
}
fn is_one(v: &f32) -> bool {
    *v == 1.0
}
fn is_zero(v: &f32) -> bool {
    *v == 0.0
}
