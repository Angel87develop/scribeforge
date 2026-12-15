//! In-memory project aggregate.
//!
//! Holds the manifest plus an ordered collection of documents. The aggregate
//! is the unit that the storage layer serialises into a `.scri` container and
//! the unit that the workspace state keeps in memory while a project is open.

use std::collections::{BTreeSet, HashMap, HashSet};

use chrono::Utc;
use uuid::Uuid;

use super::document::{Document, DocumentKind, DocumentMetaDto};
use super::manifest::Manifest;
use crate::organization::collections::Collection;
use crate::atlas::Atlas;
use crate::book::Book;
use crate::cover::Cover;
use crate::organization::timeline::TimelineEvent;
use crate::relationships::{map::RelationshipMap, About, EVERYTHING};
use crate::sheets::SheetTypes;
use crate::writing::snapshots::{Snapshot, SnapshotMeta};
use crate::writing::stats::{self, SessionStats, WritingStats};

/// Binary asset data stored in memory and written to the `assets/` directory
/// inside the `.scri` container.
#[derive(Debug, Clone)]
pub struct AssetData {
    pub bytes: Vec<u8>,
    pub mime_type: String,
    pub filename: String,
}

/// A ScribeForge project loaded in memory.
///
/// Invariants maintained by the methods below:
/// - Document ids are unique.
/// - `order` values under each parent are contiguous starting at 0.
/// - Root folders (Draft, Research, Trash) always exist and can never be
///   trashed, moved or deleted.
/// - A document is either in Trash or in its original location — never both.
/// - Image attachment ids are unique across the project; their bytes live in
///   `assets`, keyed by the same id.
#[derive(Debug, Clone)]
pub struct Project {
    pub manifest: Manifest,
    pub documents: HashMap<Uuid, Document>,
    pub assets: HashMap<Uuid, AssetData>,
    /// Snapshots per document, oldest first.
    pub snapshots: HashMap<Uuid, Vec<Snapshot>>,
    /// Words written per day.
    pub stats: WritingStats,
    /// Personal spelling dictionary.
    pub dictionary: BTreeSet<String>,
    /// The current writing session (not saved).
    pub session: SessionStats,
    /// Collections and saved searches, in tab order.
    pub collections: Vec<Collection>,
    /// Story timeline events.
    pub timeline: Vec<TimelineEvent>,
    /// The map of the relationships between characters.
    pub map: RelationshipMap,
    /// The map of the places and what joins them.
    pub place_map: RelationshipMap,
    /// The maps of the world.
    pub atlas: Atlas,
    /// The design of the printed book.
    pub book: Book,
    /// Its cover, once there is one.
    pub cover: Option<Cover>,
    /// The types of sheet that the user made, and their maps.
    pub sheet_types: SheetTypes,
}

/// Errors specific to tree manipulation. Mapped to `AppError` by the command
/// layer, but kept separate so the model has no dependency on the IPC layer.
#[derive(Debug, thiserror::Error)]
pub enum TreeError {
    #[error("document not found: {0}")]
    NotFound(Uuid),
    #[error("the {0} root cannot be modified")]
    ProtectedRoot(&'static str),
    #[error("cannot move a folder inside itself or its descendants")]
    Cycle,
    #[error("invalid parent: {0}")]
    InvalidParent(Uuid),
    #[error("operation not allowed on this document kind")]
    InvalidKind,
}

pub type TreeResult<T> = Result<T, TreeError>;

impl Project {
    /// Create a brand-new, empty project with the three mandatory root folders.
    pub fn new(mut manifest: Manifest) -> Self {
        let mut documents = HashMap::new();

        let draft = Document::new("Manuscript".to_string(), DocumentKind::DraftRoot, None, 0);
        let research = Document::new("Research".to_string(), DocumentKind::ResearchRoot, None, 1);
        let trash = Document::new("Trash".to_string(), DocumentKind::TrashRoot, None, 2);

        manifest.modified_at = Utc::now();

        documents.insert(draft.id, draft);
        documents.insert(research.id, research);
        documents.insert(trash.id, trash);

        Self::from_parts(manifest, documents, HashMap::new())
    }

    /// Assemble a project from loaded parts, with empty writing data.
    pub fn from_parts(
        manifest: Manifest,
        documents: HashMap<Uuid, Document>,
        assets: HashMap<Uuid, AssetData>,
    ) -> Self {
        Self {
            manifest,
            documents,
            assets,
            snapshots: HashMap::new(),
            stats: WritingStats::default(),
            dictionary: BTreeSet::new(),
            session: SessionStats::default(),
            collections: Vec::new(),
            timeline: Vec::new(),
            map: RelationshipMap::default(),
            place_map: RelationshipMap::default(),
            atlas: Atlas::default(),
            book: Book::default(),
            cover: None,
            sheet_types: SheetTypes::default(),
        }
    }

    // -----------------------------------------------------------------------
    // Queries
    // -----------------------------------------------------------------------

    pub fn root_of(&self, kind: DocumentKind) -> Option<&Document> {
        self.documents.values().find(|d| d.kind == kind)
    }

    pub fn root_id(&self, kind: DocumentKind) -> Option<Uuid> {
        self.root_of(kind).map(|d| d.id)
    }

    pub fn is_root(&self, id: Uuid) -> bool {
        self.documents
            .get(&id)
            .is_some_and(|d| matches!(d.kind, DocumentKind::DraftRoot | DocumentKind::ResearchRoot | DocumentKind::TrashRoot))
    }

    /// Children of a parent, ordered by `order` then title.
    pub fn children(&self, parent: Option<Uuid>) -> Vec<&Document> {
        let mut kids: Vec<&Document> = self
            .documents
            .values()
            .filter(|d| d.parent == parent)
            .collect();
        kids.sort_by(|a, b| a.order.cmp(&b.order).then_with(|| a.title.cmp(&b.title)));
        kids
    }

    /// Collect a document and all its descendants (inclusive subtree).
    pub fn subtree_ids(&self, id: Uuid) -> Vec<Uuid> {
        let mut out = Vec::new();
        let mut stack = vec![id];
        while let Some(cur) = stack.pop() {
            out.push(cur);
            for d in self.documents.values() {
                if d.parent == Some(cur) {
                    stack.push(d.id);
                }
            }
        }
        out
    }

    /// True if `ancestor` is `id` itself or an ancestor of `id`.
    pub fn is_ancestor_of(&self, ancestor: Uuid, id: Uuid) -> bool {
        if ancestor == id {
            return true;
        }
        let mut cur = self.documents.get(&id).and_then(|d| d.parent);
        while let Some(p) = cur {
            if p == ancestor {
                return true;
            }
            cur = self.documents.get(&p).and_then(|d| d.parent);
        }
        false
    }

    /// True if the document lives anywhere inside the Trash subtree.
    pub fn in_trash(&self, id: Uuid) -> bool {
        match self.root_id(DocumentKind::TrashRoot) {
            Some(trash) => self.is_ancestor_of(trash, id),
            None => false,
        }
    }

    /// True if the document lives anywhere inside the Research subtree.
    pub fn in_research(&self, id: Uuid) -> bool {
        match self.root_id(DocumentKind::ResearchRoot) {
            Some(r) => self.is_ancestor_of(r, id),
            None => false,
        }
    }

    /// Documents with a sheet of this kind, or of any, outside the Trash,
    /// oldest first.
    pub fn sheets(&self, kind: Option<&str>) -> Vec<&Document> {
        let mut list: Vec<&Document> = self
            .documents
            .values()
            .filter(|d| d.sheet.as_ref().is_some_and(|s| kind.is_none_or(|k| s.kind == k)) && !self.in_trash(d.id))
            .collect();
        list.sort_by(|a, b| a.created_at.cmp(&b.created_at).then(a.id.cmp(&b.id)));
        list
    }

    pub fn map_of(&self, about: &About) -> &RelationshipMap {
        match about {
            About::Characters => &self.map,
            About::Places => &self.place_map,
            About::Type(id) => self.sheet_types.map(id),
            About::Everything => self.sheet_types.map(EVERYTHING),
        }
    }

    pub fn map_of_mut(&mut self, about: &About) -> &mut RelationshipMap {
        match about {
            About::Characters => &mut self.map,
            About::Places => &mut self.place_map,
            About::Type(id) => self.sheet_types.map_mut(id),
            About::Everything => self.sheet_types.map_mut(EVERYTHING),
        }
    }

    /// Binder-style flat listing in tree order (parents before children).
    /// Excludes nothing — Trash items are listed under the Trash root and
    /// carry `in_trash = true`.
    pub fn binder_listing(&self) -> Vec<DocumentMetaDto> {
        fn walk(
            project: &Project,
            parent: Option<Uuid>,
            in_trash_branch: bool,
            out: &mut Vec<DocumentMetaDto>,
        ) {
            for d in project.children(parent) {
                let in_trash =
                    in_trash_branch || matches!(d.kind, DocumentKind::TrashRoot);
                out.push(DocumentMetaDto::from_doc(d, in_trash));
                // Documents can hold subdocuments, so every node is walked.
                walk(project, Some(d.id), in_trash, out);
            }
        }
        let mut out = Vec::new();
        walk(self, None, false, &mut out);
        out
    }

    pub fn get(&self, id: Uuid) -> Option<&Document> {
        self.documents.get(&id)
    }

    pub fn get_mut(&mut self, id: Uuid) -> Option<&mut Document> {
        self.documents.get_mut(&id)
    }

    // -----------------------------------------------------------------------
    // Mutations
    // -----------------------------------------------------------------------

    /// Insert a document, placing it last among its siblings.
    pub fn insert(&mut self, mut doc: Document) -> Uuid {
        let parent = doc.parent;
        let next_order = self.children(parent).len() as i32;
        doc.order = next_order;
        doc.touch();
        let id = doc.id;
        self.documents.insert(id, doc);
        self.manifest.touch();
        id
    }

    /// Renumber siblings of `parent` to be contiguous 0..n.
    pub fn renumber_siblings(&mut self, parent: Option<Uuid>) {
        let mut kids: Vec<Uuid> = self
            .documents
            .values()
            .filter(|d| d.parent == parent)
            .map(|d| d.id)
            .collect();
        kids.sort_by(|&a, &b| {
            let da = self.documents.get(&a).unwrap();
            let db = self.documents.get(&b).unwrap();
            da.order.cmp(&db.order).then_with(|| da.title.cmp(&db.title))
        });
        for (i, id) in kids.into_iter().enumerate() {
            if let Some(d) = self.documents.get_mut(&id) {
                d.order = i as i32;
            }
        }
    }

    /// Create a new document or folder under `parent`.
    pub fn create_child(
        &mut self,
        parent: Uuid,
        kind: DocumentKind,
        title: &str,
    ) -> TreeResult<Uuid> {
        if self.is_root(parent) && !matches!(parent_kind(self, parent), Some(DocumentKind::TrashRoot)) {
            // Creating inside Draft/Research roots is allowed (they are folders),
            // but the root itself stays protected.
        }
        if !self.documents.contains_key(&parent) {
            return Err(TreeError::InvalidParent(parent));
        }
        if self.in_trash(parent) {
            return Err(TreeError::InvalidKind);
        }
        let doc_kind = match kind {
            DocumentKind::Document | DocumentKind::Research | DocumentKind::Folder => kind,
            _ => return Err(TreeError::InvalidKind),
        };
        let doc = Document::new(title, doc_kind, Some(parent), 0);
        let id = self.insert(doc);
        Ok(id)
    }

    /// Rename a document or folder. Roots keep their fixed titles so the
    /// binder stays recognisable, but we allow it for future customisation.
    pub fn rename(&mut self, id: Uuid, new_title: &str) -> TreeResult<()> {
        let title = new_title.trim();
        if title.is_empty() {
            return Err(TreeError::InvalidKind);
        }
        let doc = self
            .documents
            .get_mut(&id)
            .ok_or(TreeError::NotFound(id))?;
        doc.title = title.to_string();
        doc.touch();
        self.manifest.touch();
        Ok(())
    }

    /// Duplicate a document. The copy gets new ids for itself and for each
    /// image attachment (the asset bytes are copied too). The pictures of the
    /// text are shared: their bytes never change.
    pub fn duplicate(&mut self, id: Uuid) -> TreeResult<Uuid> {
        let original = self
            .documents
            .get(&id)
            .ok_or(TreeError::NotFound(id))?
            .clone();
        if self.is_root(id) {
            return Err(TreeError::ProtectedRoot(root_name(&original)));
        }
        let mut copy = original.clone();
        copy.id = Uuid::new_v4();
        copy.title = format!("{} (copy)", original.title);
        copy.created_at = Utc::now();
        copy.modified_at = Utc::now();
        // Deep-copy attachments: new id for each, bytes duplicated.
        let mut new_attachments = Vec::with_capacity(copy.attachments.len());
        for att in &copy.attachments {
            let new_att_id = Uuid::new_v4();
            if let Some(asset) = self.assets.get(&att.id) {
                self.assets.insert(
                    new_att_id,
                    AssetData {
                        bytes: asset.bytes.clone(),
                        mime_type: asset.mime_type.clone(),
                        filename: asset.filename.clone(),
                    },
                );
            }
            let mut new_att = att.clone();
            new_att.id = new_att_id;
            new_att.created_at = Utc::now();
            new_attachments.push(new_att);
        }
        copy.attachments = new_attachments;
        // A copied character or place gets its own picture and its own colour.
        let character = copy.character.as_mut().map(|c| (&mut c.color, &mut c.portrait));
        let place = copy.place.as_mut().map(|p| (&mut p.color, &mut p.picture));
        let mut pictures = Vec::new();
        for (color, portrait) in character.into_iter().chain(place) {
            color.clear();
            pictures.push(portrait);
        }
        // The colour of any other sheet is the one of its type, or a choice.
        pictures.extend(copy.look.as_mut().map(|l| &mut l.picture));
        for portrait in pictures {
            if let Some(portrait) = portrait {
                let old = std::mem::replace(&mut portrait.id, Uuid::new_v4());
                if let Some(asset) = self.assets.get(&old).cloned() {
                    self.assets.insert(portrait.id, asset);
                }
            }
        }
        // Its relationships are others.
        for relation in copy.sheet.iter_mut().flat_map(|s| &mut s.relations) {
            relation.id = Uuid::nil();
        }
        // Insert after the original among siblings.
        let parent = original.parent;
        let insert_at = original.order + 1;
        self.shift_orders(parent, insert_at, 1);
        copy.order = insert_at;
        copy.touch();
        let new_id = copy.id;
        self.documents.insert(new_id, copy);
        crate::characters::fix_color(self, new_id);
        crate::places::fix_color(self, new_id);
        self.renumber_siblings(parent);
        self.manifest.touch();
        Ok(new_id)
    }

    /// Bump `order` of siblings from `from` onwards by `delta`.
    fn shift_orders(&mut self, parent: Option<Uuid>, from: i32, delta: i32) {
        for d in self.documents.values_mut() {
            if d.parent == parent && d.order >= from {
                d.order += delta;
            }
        }
    }

    /// Move a document to a new parent at a specific index. Guards against
    /// cycles (moving a folder into its own subtree) and root protection.
    pub fn move_node(&mut self, id: Uuid, new_parent: Uuid, index: i32) -> TreeResult<()> {
        if self.is_root(id) {
            let kind = self.documents.get(&id).unwrap().kind;
            let _ = kind;
            return Err(TreeError::ProtectedRoot("root"));
        }
        if !self.documents.contains_key(&new_parent) {
            return Err(TreeError::InvalidParent(new_parent));
        }
        if new_parent == id || self.is_ancestor_of(id, new_parent) {
            return Err(TreeError::Cycle);
        }
        // Moving into trash is a different operation (move_to_trash).
        if self.in_trash(new_parent) && !matches!(self.documents.get(&new_parent), Some(d) if d.kind == DocumentKind::TrashRoot) {
            // Restoring into a trashed folder is not allowed via move.
            return Err(TreeError::InvalidKind);
        }
        let old_parent = self.documents.get(&id).and_then(|d| d.parent);
        // Documents can hold sub-documents too (Scrivener-style).
        let doc_kind_allows_children = matches!(
            self.documents.get(&new_parent).map(|d| d.kind),
            Some(
                DocumentKind::Folder
                    | DocumentKind::Document
                    | DocumentKind::Research
                    | DocumentKind::DraftRoot
                    | DocumentKind::ResearchRoot
                    | DocumentKind::TrashRoot
            )
        );
        if !doc_kind_allows_children {
            return Err(TreeError::InvalidKind);
        }

        // `index` is the position among the new siblings, not counting the
        // moved node itself.
        let mut siblings: Vec<Uuid> = self
            .children(Some(new_parent))
            .iter()
            .map(|d| d.id)
            .filter(|&s| s != id)
            .collect();
        let index = (index.max(0) as usize).min(siblings.len());
        siblings.insert(index, id);

        if let Some(d) = self.documents.get_mut(&id) {
            d.parent = Some(new_parent);
            d.touch();
        }
        for (i, sid) in siblings.iter().enumerate() {
            if let Some(d) = self.documents.get_mut(sid) {
                d.order = i as i32;
            }
        }
        if old_parent != Some(new_parent) {
            self.renumber_siblings(old_parent);
        }
        self.manifest.touch();
        Ok(())
    }

    /// Soft-delete: move a node (with its whole subtree) into Trash,
    /// remembering the original parent so it can be restored.
    pub fn move_to_trash(&mut self, id: Uuid) -> TreeResult<()> {
        if self.is_root(id) {
            let name = self
                .documents
                .get(&id)
                .map(|d| root_name(d))
                .unwrap_or("root");
            return Err(TreeError::ProtectedRoot(name));
        }
        if self.in_trash(id) {
            // Already trashed — idempotent.
            return Ok(());
        }
        let trash_id = self
            .root_id(DocumentKind::TrashRoot)
            .ok_or(TreeError::NotFound(id))?;
        let old_parent = self.documents.get(&id).and_then(|d| d.parent);

        if let Some(d) = self.documents.get_mut(&id) {
            d.original_parent = old_parent;
            d.parent = Some(trash_id);
            d.touch();
        }
        self.renumber_siblings(old_parent);
        self.renumber_siblings(Some(trash_id));
        self.manifest.touch();
        Ok(())
    }

    /// Restore a node from Trash back to its original parent. If the original
    /// parent no longer exists (or was itself trashed), fall back to the
    /// Draft root (or Research root for research nodes) so nothing is lost.
    /// Returns the parent actually used.
    pub fn restore_from_trash(&mut self, id: Uuid) -> TreeResult<Uuid> {
        if !self.in_trash(id) {
            return Err(TreeError::InvalidKind);
        }
        let trash_id = self.root_id(DocumentKind::TrashRoot).unwrap();

        // Restoring a folder restores the folder itself; descendants that are
        // its children come along automatically because they remain parented
        // to the restored folder.
        let original_parent = self.documents.get(&id).and_then(|d| d.original_parent);
        let is_research = self
            .documents
            .get(&id)
            .is_some_and(|d| matches!(d.kind, DocumentKind::Research));

        // Determine a valid destination.
        let destination = match original_parent {
            Some(p)
                if self.documents.contains_key(&p)
                    && !self.is_ancestor_of(trash_id, p)
                    && p != trash_id =>
            {
                p
            }
            _ => {
                // Fallback: research items go back to Research, others to Draft.
                let fallback_kind = if is_research {
                    DocumentKind::ResearchRoot
                } else {
                    DocumentKind::DraftRoot
                };
                self.root_id(fallback_kind)
                    .ok_or(TreeError::NotFound(id))?
            }
        };

        if let Some(d) = self.documents.get_mut(&id) {
            d.parent = Some(destination);
            d.original_parent = None;
            d.touch();
        }
        self.renumber_siblings(Some(trash_id));
        self.renumber_siblings(Some(destination));
        self.manifest.touch();
        Ok(destination)
    }

    /// Ids of every image in use: the ones each document owns, the pictures
    /// of the texts, snapshots included, and those on the maps and the cover.
    pub fn used_assets(&self) -> HashSet<Uuid> {
        let owned = self.documents.values().flat_map(|d| d.asset_ids());
        let texts = self.documents.values().flat_map(|d| d.content.image_ids());
        let snapshots = self.snapshots.values().flatten().flat_map(|s| s.content.image_ids());
        let maps = self.map.image_ids().chain(self.place_map.image_ids()).chain(self.atlas.image_ids()).chain(self.sheet_types.image_ids());
        let cover = self.cover.iter().flat_map(|c| c.image_ids());
        owned.chain(texts).chain(snapshots).chain(maps).chain(cover).collect()
    }

    /// Permanently remove a document and its entire subtree. Also removes
    /// any image assets referenced by the purged documents.
    pub fn purge_subtree(&mut self, id: Uuid) -> TreeResult<()> {
        if self.is_root(id) {
            let name = self
                .documents
                .get(&id)
                .map(|d| root_name(d))
                .unwrap_or("root");
            return Err(TreeError::ProtectedRoot(name));
        }
        let parent = self.documents.get(&id).and_then(|d| d.parent);
        // Collect all attachment ids from the subtree before removing docs.
        let subtree = self.subtree_ids(id);
        for r in &subtree {
            if let Some(doc) = self.documents.get(r) {
                for asset in doc.asset_ids() {
                    self.assets.remove(&asset);
                }
            }
            self.documents.remove(r);
            self.snapshots.remove(r);
        }
        // Forget purged documents in collections, on the timeline and on the
        // maps.
        for c in &mut self.collections {
            c.items.retain(|i| !subtree.contains(i));
        }
        for e in &mut self.timeline {
            if e.document.is_some_and(|d| subtree.contains(&d)) {
                e.document = None;
            }
            e.characters.retain(|c| !subtree.contains(c));
            if e.place.is_some_and(|p| subtree.contains(&p)) {
                e.place = None;
            }
        }
        self.map.forget(&subtree);
        self.place_map.forget(&subtree);
        self.atlas.forget(&subtree);
        self.sheet_types.forget(&subtree);
        self.renumber_siblings(parent);
        self.manifest.touch();
        Ok(())
    }

    /// Permanently empty the Trash. Returns the number of purged documents.
    pub fn empty_trash(&mut self) -> TreeResult<usize> {
        let trash_id = match self.root_id(DocumentKind::TrashRoot) {
            Some(t) => t,
            None => return Ok(0),
        };
        let kids: Vec<Uuid> = self
            .children(Some(trash_id))
            .iter()
            .map(|d| d.id)
            .collect();
        let mut count = 0;
        for kid in kids {
            count += self.subtree_ids(kid).len();
            self.purge_subtree(kid)?;
        }
        Ok(count)
    }

    // -----------------------------------------------------------------------
    // Word counts
    // -----------------------------------------------------------------------

    /// Total word count across all non-trash, non-research documents.
    pub fn manuscript_word_count(&self) -> u32 {
        let draft_id = self.root_id(DocumentKind::DraftRoot);
        let mut total = 0u32;
        let mut stack: Vec<Option<Uuid>> = vec![draft_id];
        while let Some(parent) = stack.pop() {
            for d in self.children(parent) {
                if matches!(d.kind, DocumentKind::Document | DocumentKind::Research) {
                    total += d.word_count;
                }
                // Folders and documents with subdocuments both nest.
                stack.push(Some(d.id));
            }
        }
        total
    }

    /// Mark the project as modified now.
    pub fn touch(&mut self) {
        self.manifest.touch();
    }

    // -----------------------------------------------------------------------
    // Writing statistics
    // -----------------------------------------------------------------------

    /// Record a change in a document's word count made while writing. Only
    /// text outside the Trash counts.
    pub fn record_writing(&mut self, id: Uuid, delta: i64) {
        if delta == 0 || self.in_trash(id) {
            return;
        }
        if !matches!(
            self.documents.get(&id).map(|d| d.kind),
            Some(DocumentKind::Document | DocumentKind::Research)
        ) {
            return;
        }
        self.stats.record(stats::today(), delta);
        self.session.record(delta);
    }

    // -----------------------------------------------------------------------
    // Snapshots
    // -----------------------------------------------------------------------

    /// Freeze the current text of a document.
    pub fn take_snapshot(&mut self, id: Uuid, name: &str) -> TreeResult<SnapshotMeta> {
        if self.is_root(id) {
            return Err(TreeError::InvalidKind);
        }
        let doc = self.documents.get(&id).ok_or(TreeError::NotFound(id))?;
        let snap = Snapshot::new(id, name, &doc.title, &doc.content);
        let meta = SnapshotMeta::from(&snap);
        self.snapshots.entry(id).or_default().push(snap);
        self.manifest.touch();
        Ok(meta)
    }

    /// Snapshots of a document, newest first.
    pub fn list_snapshots(&self, id: Uuid) -> Vec<SnapshotMeta> {
        let mut out: Vec<SnapshotMeta> = self
            .snapshots
            .get(&id)
            .map(|v| v.iter().map(SnapshotMeta::from).collect())
            .unwrap_or_default();
        out.sort_by(|a, b| b.created_at.cmp(&a.created_at));
        out
    }

    pub fn snapshot(&self, id: Uuid, snapshot_id: Uuid) -> Option<&Snapshot> {
        self.snapshots.get(&id)?.iter().find(|s| s.id == snapshot_id)
    }

    pub fn delete_snapshot(&mut self, id: Uuid, snapshot_id: Uuid) -> TreeResult<()> {
        let list = self.snapshots.get_mut(&id).ok_or(TreeError::NotFound(snapshot_id))?;
        let before = list.len();
        list.retain(|s| s.id != snapshot_id);
        if list.len() == before {
            return Err(TreeError::NotFound(snapshot_id));
        }
        if list.is_empty() {
            self.snapshots.remove(&id);
        }
        self.manifest.touch();
        Ok(())
    }

    pub fn rename_snapshot(&mut self, id: Uuid, snapshot_id: Uuid, name: &str) -> TreeResult<()> {
        let snap = self
            .snapshots
            .get_mut(&id)
            .and_then(|v| v.iter_mut().find(|s| s.id == snapshot_id))
            .ok_or(TreeError::NotFound(snapshot_id))?;
        snap.name = name.trim().to_string();
        self.manifest.touch();
        Ok(())
    }

    /// Replace the document text with a snapshot's. The current text is
    /// saved as a new snapshot first, so the restore can be undone.
    pub fn restore_snapshot(&mut self, id: Uuid, snapshot_id: Uuid) -> TreeResult<()> {
        let snap = self.snapshot(id, snapshot_id).ok_or(TreeError::NotFound(snapshot_id))?;
        let content = snap.content.clone();
        let label = if snap.name.is_empty() {
            snap.created_at.format("%Y-%m-%d %H:%M").to_string()
        } else {
            snap.name.clone()
        };
        self.take_snapshot(id, &format!("Before restoring \u{201c}{label}\u{201d}"))?;
        let doc = self.documents.get_mut(&id).ok_or(TreeError::NotFound(id))?;
        doc.content = content;
        doc.touch();
        self.manifest.touch();
        Ok(())
    }
}

fn parent_kind(project: &Project, id: Uuid) -> Option<DocumentKind> {
    project.documents.get(&id).map(|d| d.kind)
}

fn root_name(d: &Document) -> &'static str {
    match d.kind {
        DocumentKind::DraftRoot => "Manuscript",
        DocumentKind::ResearchRoot => "Research",
        DocumentKind::TrashRoot => "Trash",
        _ => "root",
    }
}
