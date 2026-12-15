//! Document model including a portable rich-text representation.
//!
//! The rich-text model is intentionally a small, stable, JSON-serialisable
//! block/span tree (similar in spirit to ProseMirror / TipTap). It maps cleanly
//! to HTML for the web editor (Phase 4) and to plain text / Markdown for
//! compilation (Phase 6), without depending on any specific editor library.

use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use uuid::Uuid;

pub use super::text_image::{ImageAlign, ImageLayout, TextImage};

/// Top-level kind of a binder node. Folders may contain other nodes; documents
/// hold editable rich text. Research and Trash are special root folders.
#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq, Hash)]
#[serde(rename_all = "snake_case")]
pub enum DocumentKind {
    Folder,
    Document,
    /// Root folder containing the manuscript draft.
    DraftRoot,
    /// Root folder holding research material.
    ResearchRoot,
    /// Root folder holding soft-deleted items.
    TrashRoot,
    /// A research material node (note, image ref, attachment, etc.).
    Research,
}

impl Default for DocumentKind {
    fn default() -> Self {
        DocumentKind::Document
    }
}

/// Metadata for an image attached to a document's Notes tab. The actual
/// binary bytes live in `Project::assets`, keyed by the attachment id.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ImageAttachment {
    pub id: Uuid,
    pub filename: String,
    pub mime_type: String,
    /// User-adjusted display width in pixels (CSS px).
    #[serde(default = "default_display_width")]
    pub display_width: u32,
    /// User-adjusted display height in pixels (CSS px).
    #[serde(default = "default_display_height")]
    pub display_height: u32,
    pub created_at: DateTime<Utc>,
}

fn default_display_width() -> u32 {
    240
}
fn default_display_height() -> u32 {
    180
}

impl ImageAttachment {
    pub fn new(filename: String, mime_type: String) -> Self {
        Self {
            id: Uuid::new_v4(),
            filename,
            mime_type,
            display_width: default_display_width(),
            display_height: default_display_height(),
            created_at: Utc::now(),
        }
    }
}

/// A margin comment anchored to a fragment of the document text. The anchor
/// itself is a `Mark::Comment { id }` on the spans it covers; this record holds
/// what the comment says.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct Comment {
    pub id: Uuid,
    #[serde(default)]
    pub text: String,
    #[serde(default)]
    pub resolved: bool,
    pub created_at: DateTime<Utc>,
    #[serde(default = "Utc::now")]
    pub modified_at: DateTime<Utc>,
}

/// Structured fields of a sheet: a character, a place, an object… ("Age: 34",
/// "Atmosphere: damp, quiet"), plus relationships to other documents.
#[derive(Debug, Clone, Default, Serialize, Deserialize, PartialEq)]
pub struct Sheet {
    /// "character", "place", the id of a type of the project (see `sheets`) or
    /// "other".
    #[serde(default)]
    pub kind: String,
    #[serde(default)]
    pub fields: Vec<SheetField>,
    #[serde(default)]
    pub relations: Vec<SheetRelation>,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize, PartialEq)]
pub struct SheetField {
    #[serde(default)]
    pub label: String,
    #[serde(default)]
    pub value: String,
}

/// "Sister of" → another document (usually another sheet). The rest is what
/// the maps add (see `relationships::Relationship`).
#[derive(Debug, Clone, Default, Serialize, Deserialize, PartialEq)]
pub struct SheetRelation {
    /// Nil until the map is saved.
    #[serde(default, skip_serializing_if = "Uuid::is_nil")]
    pub id: Uuid,
    pub target: Uuid,
    #[serde(default)]
    pub label: String,
    /// The same relationship said by the other side.
    #[serde(default, skip_serializing_if = "String::is_empty")]
    pub back: String,
    #[serde(default, skip_serializing_if = "std::ops::Not::not")]
    pub mutual: bool,
    #[serde(default, skip_serializing_if = "String::is_empty")]
    pub kind: String,
    #[serde(default, skip_serializing_if = "String::is_empty")]
    pub color: String,
    #[serde(default, skip_serializing_if = "String::is_empty")]
    pub line: String,
    #[serde(default, skip_serializing_if = "String::is_empty")]
    pub note: String,
}

/// What a character sheet adds for the Characters panel and the editor. Kept
/// apart from `Sheet`, which the sheet form saves as a whole.
#[derive(Debug, Clone, Default, Serialize, Deserialize, PartialEq)]
pub struct CharacterProfile {
    /// CSS hex colour; empty while it is chosen automatically.
    #[serde(default, skip_serializing_if = "String::is_empty")]
    pub color: String,
    /// Other names in the text. `None` until the user edits them: a short
    /// name is suggested meanwhile (see `characters::names`).
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub aliases: Option<Vec<String>>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub portrait: Option<Portrait>,
    /// Part in the story: "protagonist", "antagonist"…; empty for none.
    #[serde(default, skip_serializing_if = "String::is_empty")]
    pub role: String,
}

/// What a place sheet adds for the map of places. Apart from `Sheet` for the
/// same reason.
#[derive(Debug, Clone, Default, Serialize, Deserialize, PartialEq)]
pub struct PlaceProfile {
    /// CSS hex colour; empty while it is chosen automatically.
    #[serde(default, skip_serializing_if = "String::is_empty")]
    pub color: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub picture: Option<Portrait>,
    /// "city", "forest", "building"…; empty for none.
    #[serde(default, skip_serializing_if = "String::is_empty")]
    pub kind: String,
}

/// The colour and the picture of a sheet of any other type.
#[derive(Debug, Clone, Default, Serialize, Deserialize, PartialEq)]
pub struct SheetLook {
    /// CSS hex colour; empty for the one of its type.
    #[serde(default, skip_serializing_if = "String::is_empty")]
    pub color: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub picture: Option<Portrait>,
}

/// The picture of a character or a place and the part of it shown in the
/// circle. The bytes live in `Project::assets` under `id`, uncropped.
#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq)]
pub struct Portrait {
    pub id: Uuid,
    #[serde(flatten)]
    pub view: PortraitView,
}

/// The point of the image at the centre of the circle, as a fraction of its
/// width and height, and the zoom (1 = the shorter side fills the circle).
#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq)]
pub struct PortraitView {
    pub x: f32,
    pub y: f32,
    pub zoom: f32,
}

impl PortraitView {
    pub const MAX_ZOOM: f32 = 5.0;

    pub fn sanitize(self) -> Self {
        let within = |v: f32, lo: f32, hi: f32, def: f32| if v.is_finite() { v.clamp(lo, hi) } else { def };
        Self {
            x: within(self.x, 0.0, 1.0, 0.5),
            y: within(self.y, 0.0, 1.0, 0.5),
            zoom: within(self.zoom, 1.0, Self::MAX_ZOOM, 1.0),
        }
    }
}

/// Where a card sits on a freeform corkboard, in CSS pixels.
#[derive(Debug, Clone, Copy, Default, Serialize, Deserialize, PartialEq)]
pub struct CardPos {
    pub x: f32,
    pub y: f32,
}

/// A single document (binder leaf or folder) inside a project.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Document {
    pub id: Uuid,
    pub title: String,
    #[serde(default)]
    pub kind: DocumentKind,
    /// Parent node id, or `None` for a root-level node.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub parent: Option<Uuid>,
    /// When a document is moved to Trash, its previous parent is stored here
    /// so that `restore_from_trash` can return it to its original location.
    /// `None` means the document has never been trashed (or was restored).
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub original_parent: Option<Uuid>,
    /// Sibling ordering under the parent. Lower comes first.
    #[serde(default)]
    pub order: i32,
    /// Rich-text content. Empty for folders.
    #[serde(default)]
    pub content: RichDoc,
    #[serde(default)]
    pub synopsis: String,
    /// Corkboard index-card title, independent from `title`. Empty means the
    /// card shows the document title.
    #[serde(default, skip_serializing_if = "String::is_empty")]
    pub card_title: String,
    /// Custom binder icon id (e.g. "book:red", "light-bulb"). Empty means the
    /// default icon for the document kind.
    #[serde(default, skip_serializing_if = "String::is_empty")]
    pub icon: String,
    #[serde(default)]
    pub notes: String,
    #[serde(default)]
    pub labels: Vec<String>,
    #[serde(default = "default_status")]
    pub status: String,
    pub created_at: DateTime<Utc>,
    pub modified_at: DateTime<Utc>,
    #[serde(default)]
    pub word_count: u32,
    /// Images attached to this document's Notes tab.
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub attachments: Vec<ImageAttachment>,
    /// Word-count target for this document; 0 means no target.
    #[serde(default, skip_serializing_if = "is_zero")]
    pub word_goal: u32,
    /// Margin comments; their anchors are `Mark::Comment` marks in `content`.
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub comments: Vec<Comment>,
    /// The sheet of a character, a place…, when the document is one.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub sheet: Option<Sheet>,
    /// Colour, other names and portrait, when the sheet is a character's.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub character: Option<CharacterProfile>,
    /// Colour, picture and type, when the sheet is a place's.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub place: Option<PlaceProfile>,
    /// Colour and picture, when the sheet is of any other type.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub look: Option<SheetLook>,
    /// Position on the parent's freeform corkboard.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub card_pos: Option<CardPos>,
}

fn is_zero(n: &u32) -> bool {
    *n == 0
}

fn default_status() -> String {
    "First Draft".to_string()
}

impl Document {
    pub fn new(title: impl Into<String>, kind: DocumentKind, parent: Option<Uuid>, order: i32) -> Self {
        let now = Utc::now();
        let title = title.into();
        Self {
            id: Uuid::new_v4(),
            title,
            kind,
            parent,
            original_parent: None,
            order,
            content: RichDoc::default(),
            synopsis: String::new(),
            card_title: String::new(),
            icon: String::new(),
            notes: String::new(),
            labels: Vec::new(),
            status: default_status(),
            created_at: now,
            modified_at: now,
            word_count: 0,
            attachments: Vec::new(),
            word_goal: 0,
            comments: Vec::new(),
            sheet: None,
            character: None,
            place: None,
            look: None,
            card_pos: None,
        }
    }

    /// Recompute the cached word count from the rich-text content.
    pub fn recount_words(&mut self) {
        self.word_count = self.content.word_count();
    }

    pub fn touch(&mut self) {
        self.recount_words();
        self.modified_at = Utc::now();
    }

    /// Ids of the images this document owns in `Project::assets`.
    pub fn asset_ids(&self) -> Vec<Uuid> {
        let portrait = self.character.as_ref().and_then(|c| c.portrait);
        let picture = self.place.as_ref().and_then(|p| p.picture);
        let look = self.look.as_ref().and_then(|l| l.picture);
        let pictures = [portrait, picture, look].into_iter().flatten().map(|p| p.id);
        self.attachments.iter().map(|a| a.id).chain(pictures).collect()
    }
}

// ---- Rich text model -------------------------------------------------------

/// Paragraph-level formatting attributes (alignment, spacing, indents,
/// named style). All fields are optional so an old `.scri` file deserialises
/// cleanly (additive migration — see `docs/scri-format.md`).
#[derive(Debug, Clone, Default, Serialize, Deserialize, PartialEq)]
pub struct ParaAttrs {
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub style: Option<String>,
    /// `left` | `center` | `right` | `justify`
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub align: Option<String>,
    /// Line-height multiplier (1.0, 1.15, 1.5, 2.0…)
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub line_height: Option<f32>,
    /// Space above the paragraph, in points.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub space_before: Option<f32>,
    /// Space below the paragraph, in points.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub space_after: Option<f32>,
    /// Left margin, in points.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub indent_left: Option<f32>,
    /// Right margin, in points.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub indent_right: Option<f32>,
    /// First-line indent, in points.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub indent_first: Option<f32>,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct RichDoc {
    #[serde(default)]
    pub blocks: Vec<Block>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "snake_case")]
pub enum Block {
    Paragraph {
        #[serde(default)]
        attrs: ParaAttrs,
        #[serde(default)]
        spans: Vec<Span>,
    },
    Heading {
        level: u8,
        #[serde(default)]
        attrs: ParaAttrs,
        #[serde(default)]
        spans: Vec<Span>,
    },
    /// `design` is an id of `quotes::STYLES`; empty for the first, which is
    /// also what files without it show.
    BlockQuote {
        #[serde(default, skip_serializing_if = "String::is_empty")]
        design: String,
        #[serde(default)]
        attrs: ParaAttrs,
        #[serde(default)]
        spans: Vec<Span>,
    },
    ListOrdered {
        #[serde(default)]
        items: Vec<ListItem>,
    },
    ListUnordered {
        #[serde(default)]
        items: Vec<ListItem>,
    },
    CodeBlock {
        #[serde(default)]
        text: String,
    },
    /// A scene break. `design` is an id of the `scene_breaks` catalogue; empty
    /// for the basic line, which is what files without it meant.
    Divider {
        #[serde(default, skip_serializing_if = "String::is_empty")]
        design: String,
    },
    /// A picture between two paragraphs. The ones that text runs beside, over
    /// or under belong to the block after them.
    Image(TextImage),
}

impl Block {
    /// The texts of the block: one, or one for each item of a list.
    fn texts(&self) -> Vec<&Vec<Span>> {
        match self {
            Block::Paragraph { spans, .. } | Block::Heading { spans, .. } | Block::BlockQuote { spans, .. } => vec![spans],
            Block::ListOrdered { items } | Block::ListUnordered { items } => items.iter().map(|i| &i.spans).collect(),
            Block::CodeBlock { .. } | Block::Divider { .. } | Block::Image(_) => Vec::new(),
        }
    }
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct ListItem {
    #[serde(default)]
    pub spans: Vec<Span>,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct Span {
    #[serde(default)]
    pub text: String,
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub marks: Vec<Mark>,
    /// A picture inside the sentence. Such a span has no text.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub image: Option<TextImage>,
}

impl Span {
    pub fn new(text: impl Into<String>, marks: Vec<Mark>) -> Self {
        Self { text: text.into(), marks, image: None }
    }

    pub fn image(image: TextImage) -> Self {
        Self { image: Some(image), ..Self::default() }
    }

    /// Neither text nor a picture.
    pub fn is_empty(&self) -> bool {
        self.text.is_empty() && self.image.is_none()
    }
}

/// Character marks. New variants (code_span, font_family, font_size, color,
/// highlight) were added additively; old `.scri` files without these
/// deserialize normally. Old applications reading newer files will fail on
/// unknown marks (intentional — forward-incompatible new mark vocabulary).
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(tag = "type", rename_all = "snake_case")]
pub enum Mark {
    Bold,
    Italic,
    Underline,
    Strikethrough,
    CodeSpan,
    Link {
        href: String,
    },
    FontFamily {
        family: String,
    },
    FontSize {
        pt: f32,
    },
    Color {
        hex: String,
    },
    Highlight {
        hex: String,
    },
    /// Anchor of a margin comment (see `Document::comments`). Not rendered by
    /// the compiler.
    Comment {
        id: Uuid,
    },
}

impl RichDoc {
    pub fn from_paragraph(text: &str) -> Self {
        let mut blocks = Vec::new();
        for line in text.split("\n\n") {
            let spans = vec![Span::new(line, Vec::new())];
            blocks.push(Block::Paragraph {
                attrs: ParaAttrs::default(),
                spans,
            });
        }
        Self { blocks }
    }

    /// Concatenate all span text in document order.
    pub fn plain_text(&self) -> String {
        let mut out = String::new();
        for block in &self.blocks {
            match block {
                Block::Paragraph { spans, .. }
                | Block::Heading { spans, .. }
                | Block::BlockQuote { spans, .. } => {
                    for s in spans {
                        out.push_str(&s.text);
                    }
                    out.push('\n');
                }
                Block::ListOrdered { items } | Block::ListUnordered { items } => {
                    for item in items {
                        for s in &item.spans {
                            out.push_str(&s.text);
                        }
                        out.push('\n');
                    }
                }
                Block::CodeBlock { text } => {
                    out.push_str(text);
                    out.push('\n');
                }
                Block::Divider { .. } => out.push('\n'),
                Block::Image(_) => {}
            }
        }
        out
    }

    /// Ids of the pictures in the text.
    pub fn image_ids(&self) -> Vec<Uuid> {
        self.blocks
            .iter()
            .flat_map(|b| {
                let alone = if let Block::Image(i) = b { Some(i.id) } else { None };
                let inside = b.texts().into_iter().flatten().filter_map(|s| s.image.map(|i| i.id));
                alone.into_iter().chain(inside)
            })
            .collect()
    }

    /// Whitespace-separated word count across the whole document.
    pub fn word_count(&self) -> u32 {
        self.plain_text().split_whitespace().count() as u32
    }

    pub fn is_empty(&self) -> bool {
        self.blocks.is_empty()
            || self.blocks.iter().all(|b| {
                matches!(b, Block::Paragraph { spans, .. } if spans.iter().all(Span::is_empty))
            })
    }
}

// ---- DTOs for the frontend -------------------------------------------------

/// Lightweight binder row — no content payload.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DocumentMetaDto {
    pub id: Uuid,
    pub title: String,
    pub kind: DocumentKind,
    pub parent: Option<Uuid>,
    pub order: i32,
    pub synopsis: String,
    pub card_title: String,
    pub icon: String,
    pub status: String,
    pub labels: Vec<String>,
    pub word_count: u32,
    pub word_goal: u32,
    /// Kind of sheet ("character", "place"…), when the document has one.
    pub sheet_kind: Option<String>,
    pub card_pos: Option<CardPos>,
    pub created_at: DateTime<Utc>,
    pub modified_at: DateTime<Utc>,
    /// True if the document (or any ancestor) is inside the Trash root.
    pub in_trash: bool,
}

impl DocumentMetaDto {
    /// Build a DTO from a document, computing the `in_trash` flag externally.
    pub fn from_doc(d: &Document, in_trash: bool) -> Self {
        Self {
            id: d.id,
            title: d.title.clone(),
            kind: d.kind,
            parent: d.parent,
            order: d.order,
            synopsis: d.synopsis.clone(),
            card_title: d.card_title.clone(),
            icon: d.icon.clone(),
            status: d.status.clone(),
            labels: d.labels.clone(),
            word_count: d.word_count,
            word_goal: d.word_goal,
            sheet_kind: d.sheet.as_ref().map(|s| s.kind.clone()),
            card_pos: d.card_pos,
            created_at: d.created_at,
            modified_at: d.modified_at,
            in_trash,
        }
    }
}

/// Full document including rich-text content, used when opening a node in the
/// editor.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DocumentDto {
    pub id: Uuid,
    pub title: String,
    pub kind: DocumentKind,
    pub content: RichDoc,
    pub synopsis: String,
    pub notes: String,
    pub labels: Vec<String>,
    pub status: String,
    pub word_count: u32,
    pub created_at: DateTime<Utc>,
    pub modified_at: DateTime<Utc>,
    #[serde(default)]
    pub attachments: Vec<ImageAttachment>,
    #[serde(default)]
    pub word_goal: u32,
    #[serde(default)]
    pub comments: Vec<Comment>,
    #[serde(default)]
    pub sheet: Option<Sheet>,
}

impl From<&Document> for DocumentDto {
    fn from(d: &Document) -> Self {
        Self {
            id: d.id,
            title: d.title.clone(),
            kind: d.kind,
            content: d.content.clone(),
            synopsis: d.synopsis.clone(),
            notes: d.notes.clone(),
            labels: d.labels.clone(),
            status: d.status.clone(),
            word_count: d.word_count,
            created_at: d.created_at,
            modified_at: d.modified_at,
            attachments: d.attachments.clone(),
            word_goal: d.word_goal,
            comments: d.comments.clone(),
            sheet: d.sheet.clone(),
        }
    }
}
