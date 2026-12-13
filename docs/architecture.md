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
| `scene_breaks/` | The designs of scene breaks |
| `quotes/` | The styles of quotes |
| `artwork/` | The drawings of scene breaks and quotes, as SVG, PDF and PNG |
| `sync/` | Working from several computers: conflicts and merging |
| `import/` | Importing Scrivener projects |
| `commands/` | The surface the interface can call, grouped by the same use cases |

`commands/` has one module per area (`projects`, `documents`, `search`, `images`, `sync`...). Each module only translates: it reads the state, calls the domain module and maps the result. Helpers shared by the command modules live in `commands/common.rs`. `lib.rs` registers every command by its full path, for example `commands::projects::list_templates`.

Rules:

- Business logic belongs in the domain folders, not in `commands/`.
- A new command goes in the module of its use case. Create a new module only for a new use case.

## Interface (`src/`)

- `app/`: the application shell (the switch between templates, workspace and welcome screen; the title bar).
- `features/<use case>/`: one folder per user-facing capability. Each holds its components, hooks, pure helpers and stylesheets: `binder`, `editor`, `workspace`, `projects`, `compile`, `sync`, `writing`, `preferences`, `organization`, `snapshots`, `images`, `corkboard`, `outliner`, `composition`, `inspector`, `timeline`, `sheets`, `characters`, `places`, `relationship map`, `pomodoro`.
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

## Checks

- `cargo test --manifest-path src-tauri/Cargo.toml`: the Rust tests.
- `npx tsc --noEmit`: the TypeScript check.
- `npm run i18n:check`: every interface text has a Spanish translation.
- `npm run build`: the production build of the interface.
