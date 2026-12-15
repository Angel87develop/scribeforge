# The `.scri` Container Format — ScribeForge Project

**Format version:** 1
**Stable since:** ScribeForge 0.1.0
**File signature:** ZIP archive (local file header `PK\x03\x04`), extension `.scri`

## 1. Overview

A `.scri` file is a versioned ZIP container holding a complete ScribeForge
project: manifest, documents, and project-scoped configuration. It is designed
to be:

- **Atomic** — the active file is never modified in place.
- **Portable** — no absolute host paths are stored anywhere.
- **Validated** — structural invariants are checked on every open.
- **Versioned** — old files migrate forward; files from the future are refused
  untouched.

## 2. Layout

```
MyProject.scri
├── manifest.json            (required)  Authoritative project metadata.
├── documents/
│   ├── index.json           (required)  Ordered list of document ids.
│   └── <uuid>.json          (required)  One file per document.
├── assets/
│   └── <uuid>.<ext>         (optional)  Binary image attachments (PNG/JPEG/GIF/WebP/BMP/SVG).
├── snapshots/
│   └── <doc>/<id>.json      (optional)  Snapshots of a document's text.
├── metadata/
│   ├── project.json         (required)  Mirror of manifest.config for tooling.
│   ├── stats.json           (optional)  Words written per day.
│   ├── dictionary.json      (optional)  Personal spelling dictionary.
│   ├── relationship-map.json (optional) The relationship map (section 5b).
│   ├── place-map.json       (optional)  The map of places (section 5b).
│   ├── sheets.json          (optional)  Types of sheet and their maps (section 5c).
│   ├── atlas.json           (optional)  The maps of the world (section 5c).
│   ├── book.json            (optional)  The design of the book (section 5c).
│   └── cover.json           (optional)  The cover of the book (section 5c).
└── [future dirs]            research/, backups/ — reserved.
```

Every entry uses `/` separators and UTF-8 names. Entry names that are empty,
absolute (`/…`), relative-up (`…/../…`), or contain a Windows drive letter
(`C:…`) are **rejected at open time** before any content is read.

## 3. manifest.json

```jsonc
{
  "project_id": "uuid-v4",          // immutable, generated at creation
  "name": "My Novel",
  "author": "Jane Doe",             // optional
  "format_version": 1,              // container format this file targets
  "app_version": "0.1.0",           // ScribeForge version that wrote it
  "created_at": "2026-10-17T12:00:00Z",
  "modified_at": "2026-10-17T12:05:00Z",
  "template_id": "fiction/novel",   // template origin
  "template_category": "fiction",
  "config": {                        // ProjectConfig
    "autosave": true,
    "autosave_interval_secs": 30,
    "session_word_goal": 0,
    "project_word_goal": 0,
    "backup_count": 5,
    "deadline": "2027-03-01",       // optional; YYYY-MM-DD
    "spell_language": "es",         // "es" | "en" | "es,en" | "off"
    "scene_break": "crossed-swords" // design of new scene breaks; absent or
                                    // "" = the basic line
  }
}
```

Rules:

- `format_version` 0 is invalid.
- A reader must refuse files whose `format_version` is **greater** than the
  version it supports, without modifying the file.
- A reader may open lower versions by migrating in memory; the on-disk file is
  only rewritten on the next explicit save.

## 4. documents/index.json

```json
{ "ids": ["uuid-1", "uuid-2", "…"] }
```

Ordering of ids is a fallback; the authoritative order of a document among its
siblings is the `order` field on the document itself. If `index.json` is
missing, readers may fall back to scanning `documents/*.json` (defensive mode).

## 5. documents/<uuid>.json

One JSON object per document:

```jsonc
{
  "id": "uuid",
  "title": "Chapter 1",
  "kind": "document",               // folder | document | draft_root
                                    // | research_root | trash_root | research
  "parent": "uuid-or-null",         // null for root-level nodes
  "original_parent": "uuid-or-null",// set while the node is in Trash
  "order": 0,                       // sibling index (0-based, contiguous)
  "content": { "blocks": [ … ] },   // RichDoc, see below
  "synopsis": "",
  "notes": "",
  "labels": [],
  "status": "First Draft",
  "created_at": "…",
  "modified_at": "…",
  "word_count": 0,                  // cached; recomputed on save
  "attachments": [                  // image attachments on the Notes tab
    {
      "id": "uuid",                 // matches assets/<uuid>.<ext>
      "filename": "cover.png",
      "mime_type": "image/png",
      "display_width": 240,         // user-adjusted display size (CSS px)
      "display_height": 180,
      "created_at": "…"
    }
  ],
  "word_goal": 2000,                // optional; 0 or absent = no target
  "comments": [                     // optional; margin comments
    {
      "id": "uuid",                 // matches a `comment` mark in content
      "text": "Too slow here?",
      "resolved": false,
      "created_at": "…",
      "modified_at": "…"
    }
  ],
  "character": {                    // optional; only on character sheets
    "color": "#c2475a",             // absent = chosen automatically
    "aliases": ["Elena"],           // other names in the text; absent =
                                    // suggested from the title
    "role": "protagonist",          // optional; part in the story
    "portrait": {
      "id": "uuid",                 // matches assets/<uuid>.<ext>
      "x": 0.5,                     // point of the image at the centre of
      "y": 0.4,                     // the circle, as a fraction of its size
      "zoom": 1.5                   // 1 = the shorter side fills the circle
    }
  },
  "place": {                        // optional; only on place sheets
    "color": "#3c7cc0",             // absent = chosen automatically
    "kind": "city",                 // optional; type of place
    "picture": { … }                // like the portrait of a character
  },
  "look": {                         // optional; only on sheets of other types
    "color": "#8a6d3b",             // absent = the one of its type
    "picture": { … }                // like the portrait of a character
  }
}
```

`sheet.kind` is `character`, `place` or the id of one of the types in
`metadata/sheets.json`. A sheet whose type is not there any more is kept and
shown without a type.

Structural invariants enforced by the reader:

- Document ids are unique.
- Every `parent` refers to an existing folder-kind document or is null.
- The three root folders (`draft_root`, `research_root`, `trash_root`) must
  exist; a project missing them is invalid.

## 5a. assets/<uuid>.<ext>

Binary image data referenced by `documents/<uuid>.json`: attachments,
character portraits and pictures of places (stored whole, not cropped), and the
pictures of the text and of both maps.
The `<uuid>` in the filename is the id of the attachment, portrait or picture
(distinct from the document id). The ground and the pictures of the maps of the
world and the ones of the cover are here too;
the extension encodes the format (`png`, `jpg`, `gif`, `webp`, `bmp`, `svg`).

Properties:

- Stored uncompressed (`Stored` ZIP method) since these formats are already
  compressed — avoids wasting CPU on every save.
- Import validates magic bytes against the declared MIME type, so a renamed
  executable claiming to be a PNG is rejected.
- Hard limit: 10 MB per image.
- Assets are duplicated with fresh ids when a document is duplicated, and
  removed when a document is permanently purged (Trash keeps them restorable).
- The pictures of the text are the exception: their bytes never change, so the
  copies and the snapshots of a document share them. A save writes the ones
  that some text or snapshot uses.
- Portability: like everything else in the container, assets travel with the
  file; no absolute paths are stored.

## 5b. Writing data

All of these are optional and additive; files written before they existed
open with empty defaults.

- `snapshots/<document-id>/<snapshot-id>.json` — `{ id, document_id, name,
  created_at, title, word_count, content }`, where `content` is a RichDoc.
  Snapshots of a document that no longer exists are skipped on read and
  never written.
- `metadata/stats.json` — `{ "days": { "YYYY-MM-DD": { "added": n,
  "removed": n } } }`, keyed by the writer's local date.
- `metadata/dictionary.json` — `{ "words": ["Eldoria", …] }`.
- `metadata/relationship-map.json` — `{ characters, bends, items, arrows,
  background }`: where the card of each character is (`{ "<document-id>":
  { x, y, hidden } }`), how far from a straight line each relationship or
  arrow is, what is pinned around the characters, from the back to the
  front, and the arrows that join it. Positions are CSS pixels without
  limits. An item is `{ id, x, y, width, height, kind, … }`, where `kind` is
  `note`, `text`, `quote`, `tasks`, `palette`, `shape`, `image` (its `image`
  matches `assets/<uuid>.<ext>`), `drawing` (its `points` are fractions of the
  size) or `document`.
- `metadata/place-map.json` — the same for the places. Their cards are in
  `characters` too.
- What is between two characters, or between two places, is not in the map but
  in the sheet of the one it starts from, in `sheet.relations`: `{ id, target,
  label, back, mutual, kind, color, line, note }`. Only `target` and `label`
  are always there. `label` says what the owner of the sheet is to the target;
  `back`, what the target is to the owner, when it is another word.

## 5c. The world and the book

Optional and additive too. Numbers that cannot be drawn (not finite, or far
out of the sheet) are corrected on read.

- `metadata/sheets.json` — `{ types, maps }`. A type is `{ id, name, plural,
  icon, color, fields }`, and each field `{ label, kind, options }`, where
  `kind` is `choice`, `check` or `level`, or empty for text: the value in the
  sheet is always text. `maps` has the map of each type by its id, with the
  shape of the relationship map, and the one of every sheet under `everything`.
- `metadata/atlas.json` — `{ maps, modes, usual, calendar }`.
  - A map is `{ id, name, place, width, height, across, unit, ground, backdrop,
    look, things, labels, lines, pins, journeys, own, hidden }`. Positions are
    in units of the map, from its top left corner; `across` says how long its
    width is in the world of the story, in `unit`. `place` is the document of
    the place whose inside it shows. In `look`, `gridLength` is how long a
    cell of the grid is in the world (from one flat side to the other, in
    `unit`) and `gridSize` the same in units of the map, written for the
    versions before 0.3; `gridNote` writes it beside the scale bar.
  - `ground` is the asset with the land: an opaque PNG made of five blocks, one
    under another, each as wide and as high as the map divided by 4 (one pixel
    for each cell). The colours of the blocks are, in order: land (128 is the
    coast), `steppe`, `desert`; `snow`, `rock`, `swamp`; `farm`, `ash`,
    `woods`; `jungle`, `shallow`, `deep`; `ice` and two empty ones.
  - `things` are the drawings (`stamp` is an id of the app, or `own:<asset>`),
    `lines` the rivers, roads, borders and realms (`kind`), and `pins` the
    places of the book that are on the map (`place` is their document).
  - A journey is `{ id, name, color, who, stops }`; `who` has the documents of
    the characters. A stop is `{ id, place, x, y, event, wait, by, way }`: the
    event of the timeline that happens there, the days spent, how one gets
    there (`by` is the id of a mode) and the points of the road.
  - `modes` are the ways of travelling `{ id, name, perDay, unit, medium }`,
    absent while they are the usual ones. `calendar` is `{ kind, months }`.
- `metadata/book.json` — `{ settings, title, author }`. `settings` are the ones
  of compiling, absent while they follow the writing format.
- `metadata/cover.json` — `{ design, width, height, paper, thickness, pages,
  bleed, flaps, spineUp, marks, ground, items, front }`, in millimetres. Each
  item is in a panel (`front`, `spine`, `back`, `flapFront`, `flapBack`) and
  its position is measured from the middle of it, so nothing moves when the
  spine grows. `front` is the asset with the picture that the EPUB carries.

## 6. RichDoc content model

A minimal, editor-agnostic block/span tree:

- **Blocks**: `paragraph`, `heading` (level 1–6), `block_quote { design }`,
  `list_ordered`, `list_unordered`, `code_block`, `divider { design }`.
  A divider is a scene break; `design` is the id of its ornament, absent for
  the basic line. Readers show an id they do not know as the basic line and
  keep it when saving. The `design` of a quote is the id of its style, absent
  for the first one (`classic`), with the same rule. A line break in the text
  of a quote separates two of its paragraphs.
- **Pictures**: a block `image { id, ratio, width, opacity, layout, align, x,
  y, whole }`, or a span with an empty text and an `image` with the same
  fields for the ones inside a sentence. `id` is the asset and `ratio` its
  width divided by its height. `width` is a fraction of the width of the text
  and `opacity` goes from 0 to 1. `layout` is `line` (on its own line), `wrap`
  (text beside it), `behind`, `front` or `page`; `align` is `left`, `center`
  or `right`. `x` and `y` place the ones behind and in front: the distance
  from the start of the next block, as fractions of the width of the text.
  `whole` shows all of a `page` picture instead of filling the page. Fields
  with their default value are not written (`opacity` 1, `layout` `line`,
  `align` `center`, 0, false). Pictures count no words and are not compiled.
- **Spans**: text runs with optional marks.
- **Marks**: `bold`, `italic`, `underline`, `strikethrough`, `code_span`,
  `link { href }`, `font_family`, `font_size`, `color`, `highlight`, and
  `comment { id }` (the anchor of a margin comment; not compiled).

The model maps 1:1 to HTML for the editor UI and to TXT/Markdown for
compilation, and is the only persisted representation of document text.

## 7. Safe-save procedure

1. Serialise the project fully in memory.
2. Write a fresh archive to `<target>.scri.tmp` (a hidden sibling temp file).
3. Re-open the temp archive, verify structure and re-read the manifest.
4. Replace the target:
   - direct rename where the OS allows it;
   - otherwise `rename(target, *.old) → rename(tmp, target) → remove(.old)`.
5. Copy the new file into this computer's backup folder for the project,
   `<local data dir>/com.scribeforge.app/backups/<project_id>/<name>-<timestamp>.scri`
   (`%LOCALAPPDATA%` on Windows), and prune to the newest `backup_count`
   copies. Backups stay outside the project's folder so a synced folder does
   not carry several full copies of every project. (Earlier builds wrote
   them to `<name>.backups/` next to the file; those folders are left as
   they are.)
6. On any failure before step 4 completes, the original file is untouched.

Before step 2 the app checks that the file on disk is still the version it
last read or wrote (size and modification time, then SHA-256). If another
computer saved it meanwhile, the save is refused and the two versions are
combined first (see §9a).

## 8. Open procedure

1. Open as ZIP; any ZIP error → `InvalidProject`, file untouched.
2. Validate every entry name against the traversal rules.
3. Require `manifest.json`, `documents/`, `documents/index.json`.
4. Parse manifest; reject `format_version` 0 or > supported.
5. Load documents (index-first, directory-scan fallback).
6. Check structural invariants (unique ids, parents, root folders).
7. Only then hand the project to the application state.

## 9. Portability

- No absolute paths are written into any entry.
- Assets imported in future phases are stored inside the container (or, when
  the user explicitly chooses external references, recorded as relative paths).
- Test `portability_move_file_to_new_location` copies a `.scri` to a new path
  and reopens it, asserting identical ids and name.

## 9a. Several computers (synced folders)

A project can live in a folder that a cloud client (OneDrive, Google Drive
for desktop, Dropbox, iCloud) keeps in sync between computers. ScribeForge
never talks to the cloud service; next to the project it keeps one small
sidecar file, which is **not** part of the container:

```
.MyProject.scri.sync
```

```jsonc
{
  "device_id": "uuid-v4",            // random, generated once per installation
  "device_name": "Laptop",           // chosen by the user; may be empty
  "state": "open",                    // "open" | "closed"
  "heartbeat": "2026-11-02T10:31:00Z",// refreshed every 60 s while open
  "saved_hash": "sha256-hex"          // last version this computer saved
}
```

- **Open elsewhere:** `state: "open"` from another device with a heartbeat
  younger than 180 s → the user may open read-only or anyway.
- **Still syncing:** `state: "closed"` (or a stale `open`) whose
  `saved_hash` differs from the file on disk → the newest version has not
  arrived yet; the user may wait or open what is there.
- **Changed while open:** polled every 10 s. With nothing unsaved the app
  reloads; otherwise the two versions are combined document by document,
  using the version last read or written as the common origin: a document
  changed on one side only is taken from that side, one changed on both is
  the user's choice (this computer's, the other's, or keep this one and store
  the other as a snapshot).
- **Conflict copies:** `.scri` files next to the project whose name starts
  with the project's file name and whose `project_id` matches are offered for
  combining (without a common origin nothing is deleted). When the app exits
  with unsaved changes and the file was changed elsewhere, the changes are
  written to such a copy, `<name> (<device> <date>).scri`.

The sidecar holds no account data and no paths. Missing or unreadable
sidecars are ignored.

## 10. Changelog

| Version | App        | Change                                    |
|---------|------------|-------------------------------------------|
| 1       | 0.1.0      | Initial format.                            |
| 1       | 0.1.0      | Additive: snapshots, stats, dictionary, comments, word targets, deadline, spell language. |
| 1       | 0.1.0      | Additive: `character` on character sheets (color, other names, portrait). |
| 1       | 0.1.0      | Additive: `design` on dividers and `scene_break` in the configuration. |
| 1       | 0.1.0      | Additive: `design` on block quotes. |
| 1       | 0.1.0      | Additive: `image` blocks and spans. |
| 1       | 0.1.0      | Additive: `metadata/relationship-map.json`, `role` on characters, and `id`, `back`, `mutual`, `kind`, `color`, `line` and `note` on the relations of a sheet. |
| 1       | 0.1.0      | Additive: `metadata/place-map.json` and `place` on place sheets (color, type, picture). |
| 1       | 0.1.0      | Additive: `metadata/sheets.json`, `atlas.json`, `book.json` and `cover.json`, and `look` on the sheets of other types. |
