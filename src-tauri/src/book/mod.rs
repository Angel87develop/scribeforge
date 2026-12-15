//! The book that the project will be once printed: how its pages are, and the
//! title and the author it goes out with.
//!
//! Saved in `metadata/book.json`. The book view shows it, and compiling with
//! the preset "Your Book" gives the same pages.

use serde::{Deserialize, Serialize};

use crate::compile::{CompileFormat, CompileRequest, CompileSettings};
use crate::format_profiles::FormatProfile;

/// Id of the compile preset with the design of the book.
pub const COMPILE_PRESET_ID: &str = "book";

#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
#[serde(default)]
pub struct Book {
    /// The design of its pages. Until the user changes something they are the
    /// ones of the writing format.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub settings: Option<CompileSettings>,
    /// Empty when they are the name of the project and its author.
    #[serde(skip_serializing_if = "String::is_empty")]
    pub title: String,
    #[serde(skip_serializing_if = "String::is_empty")]
    pub author: String,
}

impl Book {
    pub fn is_empty(&self) -> bool {
        *self == Book::default()
    }

    /// The design of its pages. `format` and `language` are the ones of the
    /// preferences.
    pub fn settings(&self, format: &FormatProfile, language: &str) -> CompileSettings {
        match &self.settings {
            Some(own) => own.clone().sanitized(),
            None => CompileSettings { facing_pages: true, ..format.compile_settings(language) },
        }
    }

    /// The whole book, compiled in a format.
    pub fn request(&self, format: CompileFormat, settings: CompileSettings) -> CompileRequest {
        let own = |text: &str| Some(text.trim().to_string()).filter(|t| !t.is_empty());
        CompileRequest { format, settings, include: Vec::new(), title: own(&self.title), author: own(&self.author) }
    }
}
