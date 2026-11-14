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
| `sync/` | Working from several computers: conflicts and merging |
| `import/` | Importing Scrivener projects |
| `commands/` | The surface the interface can call, grouped by the same use cases |

`commands/` has one module per area (`projects`, `documents`, `search`, `images`, `sync`...). Each module only translates: it reads the state, calls the domain module and maps the result. Helpers shared by the command modules live in `commands/common.rs`. `lib.rs` registers every command by its full path, for example `commands::projects::list_templates`.

Rules:

- Business logic belongs in the domain folders, not in `commands/`.
- A new command goes in the module of its use case. Create a new module only for a new use case.

## Interface (`src/`)

- `app/`: the application shell (the switch between templates, workspace and welcome screen; the title bar).
- `features/<use case>/`: one folder per user-facing capability. Each holds its components, hooks, pure helpers and stylesheets: `binder`, `editor`, `workspace`, `projects`, `compile`, `sync`, `writing`, `preferences`, `organization`, `snapshots`, `images`, `corkboard`, `outliner`, `composition`, `inspector`, `timeline`, `sheets`, `pomodoro`.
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

## Checks

- `cargo test --manifest-path src-tauri/Cargo.toml`: the Rust tests.
- `npx tsc --noEmit`: the TypeScript check.
- `npm run i18n:check`: every interface text has a Spanish translation.
- `npm run build`: the production build of the interface.
