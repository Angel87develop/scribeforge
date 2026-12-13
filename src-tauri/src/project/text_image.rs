//! A picture placed in the text of a document.
//!
//! The document stores where it goes and how it is shown; the bytes live in
//! `Project::assets` under its id and never change, so copies of a document
//! (and its snapshots) share them.

use serde::{Deserialize, Serialize};
use uuid::Uuid;

/// How a picture that is a block of its own sits with the text around it.
/// Pictures inside a sentence (`Span::image`) go with their line.
#[derive(Debug, Clone, Copy, Default, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum ImageLayout {
    /// On a line of its own.
    #[default]
    Line,
    /// At one side, with the text beside it.
    Wrap,
    /// Under the text, which is not moved.
    Behind,
    /// Over the text, which is not moved.
    Front,
    /// Alone on a page, as large as the page.
    Page,
}

#[derive(Debug, Clone, Copy, Default, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum ImageAlign {
    Left,
    #[default]
    Center,
    Right,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq)]
pub struct TextImage {
    pub id: Uuid,
    /// Width of the picture divided by its height.
    pub ratio: f32,
    /// Width it is shown at, as a fraction of the width of the text.
    pub width: f32,
    /// From 0 (invisible) to 1.
    #[serde(default = "one", skip_serializing_if = "is_one")]
    pub opacity: f32,
    #[serde(default, skip_serializing_if = "is_default")]
    pub layout: ImageLayout,
    /// Side of the text it is at, for `Line` and `Wrap`.
    #[serde(default, skip_serializing_if = "is_default")]
    pub align: ImageAlign,
    /// For `Behind` and `Front`: how far its top left corner is from the
    /// start of the next block, as a fraction of the width of the text.
    #[serde(default, skip_serializing_if = "is_default")]
    pub x: f32,
    #[serde(default, skip_serializing_if = "is_default")]
    pub y: f32,
    /// For `Page`: show the whole picture instead of filling the page, which
    /// cuts what does not fit.
    #[serde(default, skip_serializing_if = "is_default")]
    pub whole: bool,
}

fn one() -> f32 {
    1.0
}
fn is_one(v: &f32) -> bool {
    *v == 1.0
}
fn is_default<T: Default + PartialEq>(v: &T) -> bool {
    *v == T::default()
}

impl TextImage {
    pub fn new(id: Uuid, ratio: f32, width: f32) -> Self {
        Self {
            id,
            ratio,
            width,
            opacity: 1.0,
            layout: ImageLayout::default(),
            align: ImageAlign::default(),
            x: 0.0,
            y: 0.0,
            whole: false,
        }
    }
}
