# Architecture

ScribeForge follows the SCREAM principle: the folder structure shows what the application does, not which framework it uses. Opening `src/` or `src-tauri/src/` should tell you first that this is a writing app with projects, a binder, an editor, compiling, syncing and so on. Tauri and React are details underneath.

## Rust core (`src-tauri/src/`)

The top-level folders are use cases:

| Folder | What it does |
| --- | --- |
| `project/` | Documents, the rich-text model and tree operations |
| `storage/` | Reading, writing, checking and backing up `.scri` files |
| `templates/` | The project templates |
| `compile/` | Compiling to TXT, Markdown, HTML, DOCX, PDF and EPUB |
| `writing/` | Statistics, snapshots and diffs, spelling, find and replace |
| `organization/` | Labels, statuses, collections, links, timeline |
| `characters/` | The characters of the story: names, colors and how often the text names them |
| `places/` | The places of the story: names, colors, pictures and types |
| `relationships/` | What is between the characters, or between the places, kept in their sheets, and the map that shows each of them |
| `sheets/` | Sheets of anything, with the types that the user makes |
| `atlas/` | The maps of the world: what is drawn on them, the places and the journeys |
| `book/` | The design of the book and the title it goes out with |
| `cover/` | The cover of the book, and its file for the printer |
| `fonts/` | The installed fonts, and the part of them that a PDF carries |
| `scene_breaks/` | The designs of scene breaks |
| `quotes/` | The styles of quotes |
| `artwork/` | The drawings of scene breaks and quotes, as SVG, PDF and PNG |
| `sync/` | Working from several computers: conflicts and merging |
| `import/` | Importing Scrivener projects |
| `updates/` | New versions of the program: looking for them, checking who signs them and installing them |
| `commands/` | The surface the interface can call, grouped by the same use cases |

`commands/` has one module per area (`projects`, `documents`, `search`, `images`, `sync`...). Each module only translates: it reads the state, calls the domain module and maps the result. Helpers shared by the command modules live in `commands/common.rs`. `lib.rs` registers every command by its full path, for example `commands::projects::list_templates`.

Rules:

- Business logic belongs in the domain folders, not in `commands/`.
- A new command goes in the module of its use case. Create a new module only for a new use case.

## Interface (`src/`)

- `app/`: the application shell (the switch between templates, workspace and welcome screen; the title bar).
- `features/<use case>/`: one folder per user-facing capability. Each holds its components, hooks, pure helpers and stylesheets: `binder`, `editor`, `workspace`, `projects`, `compile`, `sync`, `writing`, `preferences`, `organization`, `snapshots`, `images`, `corkboard`, `outliner`, `composition`, `inspector`, `timeline`, `sheets`, `characters`, `places`, `relationship map`, `family tree`, `world map`, `book view`, `cover`, `updates`, `pomodoro`.
- `shared/`: code used by several features.
  - `shared/ipc/`: the calls to Rust. One module per backend domain, mirroring `src-tauri/src/commands/`. Each module holds its DTO types and its command wrappers. `index.ts` re-exports the types and builds the `api` object.
  - `shared/i18n/`: `t()` and the Spanish translation table.
  - `shared/ui/`: icons and other small shared widgets.
  - `shared/styles/`: global and dialog styles.
- `main.tsx`: the entry point, required by `index.html`.

### Anatomy of a feature

`features/workspace/` shows the pattern for a larger feature:

```
workspace/
├── Workspace.tsx          composes the hooks and draws the layout
├── menus.ts               pure menu definitions and their disabled rules
├── model.ts               constants and helpers
├── hooks/                 state and behaviour (useProjectState, useSyncSession, useSaving, useWorkspaceActions...)
└── components/            presentational pieces (StatusBar, SyncBanners, WorkspaceDialogs, SearchOverlay)
```

Rules:

- Components draw; state, side effects and backend calls live in `hooks/` (or in plain modules for logic that needs no React).
- Features call the backend only through `shared/ipc` (`api.someCommand()`), never with `invoke` directly.
- A feature may import from `shared/` and from the public components or hooks of another feature. Do not reach into another feature's internal files.
- When a file grows past about 400 lines, extract its hooks and sub-components into the feature's folders.

## Adding a feature

1. If the feature needs backend work, add a module under `src-tauri/src/commands/` (or extend the existing one for its use case) and register its commands in `lib.rs`.
2. Add the matching domain module under `src/shared/ipc/`, export it from `index.ts`, and add it to the `api` object.
3. Create `src/features/<name>/` with its components, hooks and styles.
4. Add the Spanish text for every new string to `src/shared/i18n/es.ts`, then run `npm run i18n:check`.

The scene break designs are one catalogue, `src/features/Scene Breaks/designs.json`, read by the interface and built into the backend, so the screen and the compiled files show the same drawing. It is generated: edit the drawings in `tools/scene-breaks/designs/` and run `node tools/scene-breaks/build.mjs`. Documents store the id of a design, so an id must never change.

Quotes work in a similar way. `src/features/Quotes/quotes.css` draws their styles in the editor, in the menu and in the compiled HTML and EPUB, which include the file as it is: keep it to properties that e-book readers know. PDF and DOCX have no stylesheets and follow the measures in `src-tauri/src/quotes/mod.rs`, so change both. The quotation marks are in `marks.json`, drawn by `node tools/quotes/build.mjs`.

Pictures of the text are in two places. `src/features/Text Images/` has the panel, the styles and the loading of files; the editor part is in `src/features/Editor/`: `TextImage.ts` (nodes, keyboard and clipboard), `TextImageView.ts` (drawing and dragging), `textImageCommands.ts` (changes to the document) and `textImageLines.ts` (lining them up with the text). Sizes and positions are fractions of the width of the text, so a picture looks the same in a narrow pane, in Scrivenings and in Composition Mode.

The relationship map and the map of places are the same one, `src/features/Relationship Map/StoryMap.tsx`, with other cards. `RelationshipMap.tsx` gives it the characters and `src/features/Places/PlaceMap.tsx` the places. What is different between them (the kinds of line, the types of card, the words of the interface, the shortcut) is in `lib/subjects.ts`, which the components read with `useSubject()`: they never ask which map they are in. In Rust it is the `About` that the functions of `src-tauri/src/relationships/mod.rs` take.

`StoryMap.tsx` holds what is selected and joins the pieces: `hooks/useMapData.ts` loads, saves and undoes; `hooks/useScene.ts` works out what is drawn and where; `hooks/useGestures.ts` follows the pointer; `hooks/useView.ts` moves and zooms; `hooks/useArranging.ts` gives the cards their position. Every change the user can make is a function in `lib/changes.ts` from the old data to the new one, so undo only has to keep the old one. What is being dragged is not data until it is released: it goes in `Live`. Relationships are stored in the sheets of the characters and the places (`src-tauri/src/relationships/mod.rs`) and everything else in the map itself (`map.rs`). The background, the panels and the position of the view are in `relationship-map.css` and `localStorage`.

The sheets of everything use the same map: `About` is then the type of the sheets. `src/features/Sheets/Library.tsx` is the place where the types are made and the sheets are filled in.

The family tree (`src/features/Family Tree/`) stores nothing of its own. `lib/family.ts` reads the family behind the relationships, `lib/generations.ts` and `lib/order.ts` decide who goes where, `lib/drawing.ts` gives the lines, and `lib/changes.ts` turns each change into relationships.

The maps of the world (`src/features/World Map/`) have an engine without React. `editor/MapEditor.ts` holds the open map, its tools and what was done and undone; the components subscribe to it with `useEditor()`. `engine/ground/` keeps the land as a grid of cells and draws it with WebGL; `engine/scene/` draws the rest; `engine/stamps/` has the drawings, as paths; `engine/route.ts` finds the roads. Distances, journeys and dates are plain functions in `lib/`.

The book view (`src/features/Book View/`) does not lay out anything: `src-tauri/src/compile/pdf` makes the pages and the view shows them, so the screen and the PDF cannot differ. `compile/pdf/objects.rs` writes the objects of a PDF, for the book and for the cover.

The cover (`src/features/Cover/`) is the other way round: `engine/paint.ts` draws it, on the screen and for the printer. `lib/print.ts` sends Rust the picture of what is drawn and the letters apart, so that they go into the PDF as letters. `lib/sheet.ts` has the measures of the sheet and `lib/troubles.ts` what a printer would complain about.

New versions are in `src-tauri/src/updates/` and `src/features/Updates/`. How they are published, and why a copy trusts them, is in [releases.md](releases.md). A copy installed from the Microsoft Store runs inside a package (`updates/store.rs`) and leaves its updates to the Store; the package is made by `tools/release/store.mjs` and sent as [store.md](store.md) says. What has to be stored before the program closes registers with `beforeLeaving` (`src/shared/leaving.ts`).

## Checks

- `cargo test --manifest-path src-tauri/Cargo.toml`: the Rust tests.
- `npx tsc --noEmit`: the TypeScript check.
- `npm run i18n:check`: every interface text has a Spanish translation.
- `npm run build`: the production build of the interface.
