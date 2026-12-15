# ScribeForge

ScribeForge is a desktop writing app for long projects: novels, scripts, research, anything you want to break into pieces and put back together. It takes its workflow from Scrivener, but has its own look and its own project format, `.scri`.

It is built with Rust (Tauri 2) and React with TypeScript. It runs on Windows today, and the code is written so it can be adapted to macOS and Linux.

Everything stays on your computer. There are no accounts and no cloud services. The only thing it asks the internet is whether there is a new version, and that can be turned off (see [New versions](#new-versions)).

## Getting started

You will need:

- Rust 1.77 or newer (install it with `rustup`)
- Node.js 18 or newer, with npm
- Windows 10 or 11 with WebView2 (already installed on current systems)

Install the dependencies:

```bash
npm install
```

Generate the app icons (only needed the first time):

```bash
npm run icon
```

Start the app in development mode:

```bash
npm run tauri dev
```

To build an installer for yourself, run the command below. The result goes to `src-tauri/target/release/bundle/`.

```bash
npm run tauri build
```

To publish a version for everybody, see [docs/releases.md](docs/releases.md). To send it to the Microsoft Store, see [docs/store.md](docs/store.md).

## Running the tests

```bash
cargo test --manifest-path src-tauri/Cargo.toml
```

Check that every interface text has a Spanish translation:

```bash
npm run i18n:check
```

The tests cover the `.scri` format and the binder: saving and reopening, creating projects from templates, detecting damaged files, blocking unsafe paths inside archives, moving projects between machines, and the full trash, restore and delete cycle. They also check that image attachments survive saving, resizing, duplicating and moving, and that compiling produces valid TXT, Markdown, HTML, DOCX, PDF and EPUB files with the right documents, presets and selection. The writing tools are covered too: daily statistics and streaks, the words-a-day target, snapshots (word-level comparison, restore, removal with the document), spelling in Spanish and English with the personal dictionary, find and replace with regular expressions across formatted text, and that comments, targets, snapshots, statistics and the dictionary all survive saving and reopening.

## What you can do

### Start a project

When the app opens, you choose a template. There are 30 of them, grouped into Getting Started, Blank, Fiction, Non-Fiction, Scriptwriting and Miscellaneous. Fiction, non-fiction and script templates come with a starting set of folders and documents. A blank project has only the three fixed sections: Manuscript, Research and Trash.

From the same window you can reopen a recent project or open any `.scri` file. If a file is damaged or was made by a newer version of the app, you get a clear message and the file is left untouched.

### Organize with the binder

The binder on the left holds the whole project as a tree.

- Create documents and folders, rename them by double-clicking, duplicate them, and drag them to reorder or move them. Dropping on the top or bottom edge of a row places the item before or after it; dropping on the middle puts it inside.
- Documents can have subdocuments. Drag a document onto the middle of another document, or right-click a document and choose New Subdocument. A document with children gets an arrow you can use to expand or collapse it.
- Give any item its own icon. Right-click and choose Change Icon to pick from books, flags, notepads and way-station signs in several colors, character and location icons, to-do boxes, and about thirty more. Reset Icon to Default brings back the normal icon.
- Deleting moves items to the Trash, where you can restore them or delete them for good. The Manuscript, Research and Trash sections themselves cannot be deleted or moved.

### Characters

The Characters tab, next to Binder, lists everyone in the story with how many times the text names them (x12). The switch below it chooses between All, for the whole manuscript, and In Chapter, for the chapter you are in.

- Add a character by typing a name in the box at the bottom. Characters are the same thing as character sheets, so the sheets a project already has appear by themselves, and each character has a sheet to fill in.
- Click a character to change the name, the color, other names that count as the same person (a nickname, a surname) or the picture. Drag the picture to choose the part that shows in the circle and use the wheel or the slider to zoom. Without a picture, the circle shows the initial.
- Each character gets a color automatically. While you write, the names appear inside a faint box of that color. The boxes are only on screen: they are not part of the text and are never compiled.
- Only whole names count, and capitals matter: for a character called Rosa, "Rosa" and "ROSA" count but "rosa" does not. Research, sheets and the Trash are not counted.

### Relationship map

The Relations tab, next to Characters, opens a map with a card for each character and lines that say what is between them. It also opens from View, from the toolbar and with Ctrl+Shift+G.

- Drag one of the dots of a card to another character to join them. The panel on the right says what each one is to the other: family, love, friendship, alliance, conflict, guidance, work or secrets, with ready-made words for each or your own. A relationship can go both ways or one, and have notes, a color and a kind of line. Drag its name to bend the line.
- Relationships are kept in the character sheets, so the ones a project already has appear by themselves. A sheet also lists the ones that start from other characters.
- Each character can have a role (protagonist, antagonist, secondary...), which shows on the card.
- Pass the pointer over a card to see only who is related to it. Right-click a character in the Characters tab to find it on the map.
- The bar at the bottom adds notes, text, quotes, to-do lists, shapes, color palettes and pictures, and draws by hand. Chapters, places and other documents can be dragged from the panel on the left. Any of them can be joined to a character with an arrow.
- The wheel zooms, dragging the sheet moves around, and Shift with a drag selects several things. The button with a question mark lists the rest of the shortcuts.
- "Arrange the characters" places everybody again, related ones near each other. "What is shown" hides kinds of relationships and changes the background: kraft paper, white paper, dots, graph paper, cork or night.
- The whole map can be saved as a PNG picture. It is not part of the text and is never compiled.

### Place map

The Places button next to Relations opens the same kind of map for the places of the story. It also opens from View, from the toolbar and with Ctrl+Shift+K.

- Add a place by typing a name in the box at the bottom of the panel on the left. Places are the same thing as place sheets, so the sheets a project already has appear by themselves.
- Each place can have a type (city, village, castle, forest, island, ruins...), a color and a picture. Without a picture, the card shows a drawing of its type. Double-click a card to change them.
- Drag one of the dots of a card to another place to join them. The ready-made words are about places: ways (road, river, sea route, secret passage...), what is inside what, nearness, trade, alliance, conflict, power and the past.
- Connections are kept in the place sheets, which also list the ones that start from other places. Right-click a place in the binder to find it on the map.
- Notes, drawings, backgrounds, shortcuts and saving as a picture work as in the relationship map. Each map has its own.

### Sheets of everything

Anything in the world of the story can have its sheet: objects, factions, languages, creatures, religions, clues. The library shows them all, by type. It opens from View, from the toolbar and with Ctrl+Shift+E.

- Characters and Places are always there. "New type" adds others: twelve are ready to use (Object, Faction, Magic, Language, Creature, Religion, People and culture, Event of the past, Invention, Plant or substance, Ship or vehicle, Clue), or start one from nothing.
- Each type has its name, color, emblem and fields. A field can be text, a list to choose from, a yes or no, or a level. When a field changes its name, the sheets follow and keep what was written.
- Click a sheet to fill it in, give it a color or a picture, and join it to any other. Sheets are documents of the binder, so they can also be opened and written there.
- Each type has its own map, like the one of the characters, and there is another with the sheets of every type.

### Family tree

View > Family Tree (Ctrl+Shift+Y) draws the characters who are family, by generations. There is nothing to place: it arranges itself from the relationships.

- Use the buttons around a card to add a parent, a sibling, a partner or a child, or drag a character over another and say what they are.
- What is changed here is changed in the relationships of the characters, so the sheets and the relationship map always say the same.
- The tree warns about what cannot be: a child older than a parent (by the age in their sheets), somebody with three parents by blood, or an ancestor of oneself.
- It can show the whole family, the ancestors, the descendants or the close family of somebody, tell what each one is to the person selected, and be saved as a PNG picture.

### Maps of the world

View > Maps of the World (Ctrl+Shift+A) is for drawing the geography of the story. Start from an empty sea, a plain, a whole world made by chance, or a map you already have, to use as it is or to trace over.

- Raise land and sink it with a brush, and paint the terrains on it: grass, woods, sand, snow, swamp. Coasts take their detail by themselves.
- Put stamps: mountains, trees, towns, buildings, ships, sea serpents, and also modern and science-fiction ones. They can be put one by one or with a brush that spreads a mix of them. You can add your own pictures.
- Draw rivers, roads, borders and realms, and write names that follow a curve.
- Six styles change the look of the whole map: Painted, Parchment, Engraving, Atlas, Night chart and Star chart. There are also frames, grids, a compass, a scale bar and torn edges.
- Put on the map the places of the book. Double-click one to open the map of its inside, or its sheet.
- **Journeys.** Choose who travels and click each stop. The road can be found for you, following roads and going around obstacles. Each stretch has a way of travelling, and the journey says how many days it takes. Stops can be joined to the events of the timeline.
- **Does it fit?** With the distances, the ways of travelling and the dates of the timeline, the map warns when a character is in two far places with too little time in between.
- The bar of time moves the characters over the map as the story goes. The calendar can be your own, with its months.
- "Distances" measures a way and says how long it takes by each means.
- A map can be saved as a PNG picture.

### Write

The editor is built on Tiptap. It supports:

- Bold, italic, underline and strikethrough
- Font family, font size, text color and highlight color
- Alignment, plus line spacing, paragraph spacing and indents (the ¶ button on the formatting bar)
- Paragraph styles such as Title, Subtitle, Heading 1 to 3, Verse, Caption and Attribution
- Bulleted and numbered lists, and code blocks

Some details:

- Markdown is not converted. Typing `# `, `**`, `- ` or `> ` leaves the text exactly as you typed it, and so does pasting.
- Two hyphens in a row (`--`) turn into an em dash (—). This does not happen inside code.
- Smart typography (Preferences > Editor): a typed `"` becomes Spanish quotes « » (with “ ” inside them) or curly quotes “ ”, by default those usual in the interface language, a typed `'` becomes ‘ or ’, three dots become an ellipsis (…), and a hyphen and a space at the start of a paragraph become a dialogue dash (—). Each can be turned off.
- Text copied from a PDF or an e-mail, where every line ends in a line break, is joined back into paragraphs when pasted (lines starting with a dialogue dash or a list marker always start a new paragraph). For text pasted before, Edit > Join Broken Lines does the same on the selection or the whole document; Ctrl+Z undoes it.
- Your work is saved to the project shortly after you stop typing, and the whole project is autosaved every 30 seconds when it has changes. The interval can be changed in Preferences.

### Scene breaks

Ctrl+Alt+Enter, or Insert > Scene Breaker, puts a scene break at the caret and leaves you at the start of the next scene. In the middle of a paragraph it divides it.

- Insert > Scene Breaker > Style opens a gallery with 191 designs in eleven groups. The one you choose is inserted, and Ctrl+Alt+Enter uses it from then on. Each project remembers its own.
- Click a scene break in the text to change its design or remove it. Only that one changes.
- Breaks take the color and size of the text. When compiling they are drawn in PDF, Word, EPUB and HTML; see Compile for how to get `#` or `* * *` instead.

### Quotes

Insert > Quote lists eight styles of quote, each with a sample: Classic, Editorial, Pull Quote, Ornamental, Framed, Spotlight, Minimal and Modern. The one you choose is applied to the paragraph at the caret, or to all the selected ones as a single quote. In an empty paragraph it starts a quote to write in.

- With the caret in a quote, the same list changes the style of that quote alone, and "Remove quote formatting" turns it back into plain text.
- Press Enter twice at the end of a quote to go on writing after it.
- The text is centered unless you align it another way from the format bar.
- When compiling, quotes keep their style in PDF, Word, EPUB and HTML. Word draws them with square corners.

### Images

Insert > Image puts pictures in the text of a chapter. You can also paste them or drop the files where you want them. Select a picture to open its panel:

- **In the sentence**: part of the line, like one more word.
- **Own line**: between two paragraphs, at the left, the center or the right.
- **Wrap text**: at one side, with the text beside it. Its top lines up with the capitals of the first line and its bottom with a line of text; for that it is drawn up to 12 % larger or smaller.
- **Behind text** and **In front of text**: anywhere on the page, without moving the words. To select one behind the text, click where there are no letters, or Alt+click.
- **Full page**: as large as the page, margins included. It fills the page, or shows the whole picture.

Drag a corner to change the size and drag the picture to move it; Escape cancels while you drag. The panel also has the width, the opacity, choosing another picture and deleting it. Typing with a picture selected goes on after it, and Ctrl+Z undoes each change in one step.

Pictures are stored in the project file. Compiled files do not include them.

### Writing tools

**Targets.** Tools > Project Targets sets a word goal for the manuscript, an optional deadline and a goal for each writing session. With a goal and a deadline, ScribeForge works out how many words a day you still need (counting today). Each document can have its own target in the Inspector's Metadata tab; it shows as a progress bar in the editor's title bar. The status bar shows the session and the manuscript progress; click either to open the targets. The session counts the words written since the project was opened, and New Session starts it again.

**Statistics.** Tools > Writing Statistics shows the words written today, in the last 7 and 30 days, the current and longest streak of writing days, the best day and the daily average, with a heatmap of the last twelve months and a chart of the last 30 days. Hover a day to see its numbers. Only words you type count; find and replace or restoring a snapshot does not.

**Snapshots.** Documents > Take Snapshot (Ctrl+5) keeps a copy of the document's text. The Inspector's Snapshots tab lists them: name or rename them, compare one with the current text or with another snapshot (removed words struck through in red, added words underlined in green), restore one, or delete it. Restoring keeps the replaced text as a new snapshot, so it can be undone.

**Spelling.** Misspelled words get a wavy red underline. Right-click one for suggestions, to add it to the dictionary or to ignore it. Tools > Spelling chooses the language (Spanish, English, both, or off) and manages the personal dictionary. Both are saved in the project file. The Spanish and English Hunspell dictionaries are built into the app, so nothing is downloaded.

**Find and replace.** Edit > Find and Replace (Ctrl+H) searches the whole project or the current document, optionally with regular expressions (`$1` in the replacement inserts the first group), matching case or whole words, and also in titles, synopses and notes. Every match is listed with its context and what it would become; untick the ones to leave alone. Before changing a document's text, ScribeForge takes a snapshot of it, so any replacement can be undone. The Trash is never searched.

**Comments.** Select some text and press Ctrl+Shift+M (or the speech-bubble button on the formatting bar) to attach a comment. Comments appear in a margin to the right of the text, next to the passage they belong to. Click one to select its text; mark it resolved, reopen it or delete it. If the commented text is deleted, the comment is listed at the bottom of the margin so it can be removed. Comments are never compiled.

**Typewriter mode.** View > Typewriter Mode (Ctrl+Shift+T), or the Typewriter button under the editor, keeps the line you are writing in the middle of the screen.

### Split the editor

Use the buttons under the editor to show two documents side by side (Vertical) or one above the other (Horizontal).

- Click inside a pane to make it active. The formatting bar at the top, the binder and the Inspector then all work with that pane.
- Choosing a document in the binder opens it in the active pane.
- Each pane has an X in its title bar to close it. The other pane stays open.
- If the same document is open in both panes (on its own or inside Scrivenings), it is read-only in the second pane so your edits never overwrite each other.

### Folder views: Scrivenings, Corkboard and Outliner

A folder, or a document with subdocuments, has a view switcher in its title bar. Each pane remembers its choice.

- **Scrivenings** shows every document inside, one after another, so you can read and edit them as one continuous text. A dashed separator with the document's title divides them; click the title to open that document on its own. Each document still saves separately, and the formatting bar follows the one you are typing in.
- **Corkboard** shows index cards (see below).
- **Outliner** shows everything inside as a table: title, synopsis, status, label, keywords, words, created and modified. Choose which columns to show from the Columns menu. Click a column header to sort; sorting only changes the display, never the binder order. Double-click a title, synopsis, label or keywords to edit it, and change the status from its list. Drag rows to reorder them or drop one inside another, as in the binder. Word counts for folders and parent documents include everything inside them.
- Documents with subdocuments also have **Text**, which shows the document's own text.

### Corkboard

Click a folder and its contents appear as index cards, one per document.

- Each card shows a title and a short summary.
- The summary on a card is the document's synopsis, which is separate from the document text. Until you write one, the card shows the start of the document in grey. Editing the card never changes the document text.
- The card title is also separate. Changing it does not rename the document. Clear the field to go back to the document's own title.
- Double-click the top of a card to open it. The last card, New card, adds a document to the folder.

### Inspector

The panel on the right shows details for the selected document. The blue *i* at the right end of the toolbar hides it and brings it back (also View > Hide Inspector, or Ctrl+Shift+I); the choice is remembered.

- **Synopsis**: a short summary, also shown on the corkboard.
- **Notes**: free-form notes, with image attachments. Drop images in or use the image button, and right-click an image for more options. The arrow next to *Notes* folds the notes text away so the images get the whole tab. With *Fit* on (the default) images fill the panel width, never taller than the visible panel, and follow the Inspector as it is resized; with *Fit* off each image keeps its own size, which you set by dragging its corner. Images are stored inside the `.scri` file, up to 10 MB each.
- **Metadata**: status, label, keywords, word and character counts, and dates.

### Composition mode

View > Composition Mode (F11) or the full-screen button on the toolbar opens the selected document full screen, on a page over a plain background, with nothing else on screen. A folder or a document with subdocuments opens as one continuous text.

Move the pointer to the bottom of the screen to show the controls: background color, page and text colors, page width, text size and page opacity. Your changes are remembered. Press Escape or F11 to leave.

### Compile

File > Compile (Ctrl+Shift+P) turns the manuscript into a single file: PDF, Word (DOCX), EPUB, HTML, Markdown or plain text.

- **Contents**: tick the documents and folders to include. Ticking a folder ticks everything inside it. The whole Manuscript is selected to start with; Research items can be added too. The Trash is never compiled.
- **Presets** fill in the settings for a common format, and you can change any of them afterwards:
  - *Standard Manuscript*: Courier 12 pt, double spaced, 1-inch margins, indented paragraphs, chapters on new pages, `#` between scenes, a title page with an approximate word count, and an "Author / TITLE / page" header.
  - *Ebook*: serif type, comfortable spacing, `* * *` between scenes and one chapter per file in EPUB.
  - *Screenplay*: Courier 12 pt, single spaced, 1.5-inch left margin, scene titles in capitals and no paragraph indents.
  - *Writing Format*: the active writing format profile from Preferences > Format (see below), as it is now.
- **Settings**: title and author, font, size, line spacing, alignment (left or justified), first-line indent, space before and after paragraphs, scene separator, chapter title size, folder and document titles, capitals, keeping bold and italics, drawing scene breaks and quotes with their style, title page, paper size (Letter, A4 or A5), margins, a running header, chapters on new pages and page numbers.
- Scene breaks inside a document are drawn with their style, except in the *Standard Manuscript* and *Screenplay* presets, which write the scene separator instead. "Scene breaks with their style" changes it.
- Quotes are drawn with their style in the same presets as scene breaks, and are indented italics in the others. "Quotes with their style" changes it.
- Folders become chapter headings. Documents in the same folder are separated by the scene separator when their titles are hidden.
- Plain text, Markdown and HTML can be previewed in the dialog before saving.

The PDF writer uses the built-in PDF fonts (Courier, Times and Helvetica), choosing whichever is closest to the font you picked, so no font files are embedded. Text in Western European languages (including accents, ñ, ¿ and ¡, curly quotes and dashes) comes out correctly; characters outside that set appear as "?". Use DOCX if you need other scripts.

### The book

View > The Book (F8) shows the manuscript as the book it will be, two pages at a time, with its numbers, headers and blank pages.

- "Design" sets the size of the page (from a pocket book to A4), the margins, the letter, the lines, how chapters begin and what the headers say. Until you change something, it is the writing format of the editor.
- Click a paragraph to go to it in the text. Shift+F8 keeps the page beside the text while you write, and it follows you.
- Words are hyphenated in Spanish and English.
- "Save as PDF" makes the file for the printer, with the fonts inside. Compiling with the preset *Your Book* gives the same pages.

### The cover

View > Cover of the Book (F9) draws the whole cover on one sheet: back, spine and front, and the flaps if it has them.

- The spine is as wide as the pages of the book, for the paper you choose, and it changes when the book grows.
- Start from one of the designs and change whatever you like: the drawing, the colors, the letters, your own picture or one of your maps. Add text, shapes, ornaments and the ISBN with its bars.
- It warns about what a printer would send back: text too close to the cut, letters on a spine that is too thin, a picture with too few points, a wrong ISBN.
- See the finished book and turn it around.
- Save the PDF for the printer (with bleed and marks), the front for the shops as a JPG, or a picture of the standing book. EPUB files carry the front as their cover.

### Preferences

Tools > Preferences (Ctrl+,) sets:

- **General**: light or dark theme, or follow Windows; how many recent projects to remember.
- **Editor**: typewriter mode and smart typography.
- **Format**: the writing format profile. Pick one of eight profiles (Classic Novel, Modern Novel, Japanese Light Novel, Web Novel, Professional Manuscript, Epic Fantasy, Pocket Novel, Cinematic Novel), see a preview and apply it. Each profile can be adjusted and restored to its original values; changes are kept per profile and never alter the others.
  - *Editor* values (font, size, alignment, line spacing, first-line indent, space before and after paragraphs, no indent after a heading or scene break) change how text looks while writing, previewed live while the dialog is open. They are defaults: paragraphs you formatted yourself keep their own alignment, spacing and indents, and the document text is never rewritten. If the profile's font is not installed, the editor uses a similar one and the tab says which.
  - *Export* values (page size, margins including the binding side, chapter start, scene separator, chapter title size, page numbers and header) do not change the editor. They are used by the *Writing Format* compile preset. Page, margins, numbering and header apply to PDF and DOCX only.
  - The text column width is also set here; it is shared by all profiles.
- **Saving**: autosave on or off, how often it runs, and how many backups to keep in `<name>.backups/`.
- **Composition**: the default look of composition mode.
- **Updates**: whether to look for new versions once a day, and a button to look now.
- **Languages**: the interface language, English or Español. It changes as soon as you press Save, without closing the project. Menus, dialogs, messages, templates, native file dialogs and dates switch language; your documents, label and status names, and the text of projects created earlier stay as they are. New sheets and new documents get their default names in the chosen language.

### New versions

Once a day ScribeForge asks its site which is the last version. The question carries nothing about you, your computer or your projects. If there is a newer one it is downloaded without interrupting, and the title bar says that it is ready: install it at once, leave it for when you close the program, or skip it. Your project is saved before.

Nothing is installed unless it is signed with the key of ScribeForge. Preferences > Updates turns it off, and Help > Look for New Versions asks at any moment.

The copy from the Microsoft Store never asks: the Store keeps it up to date.

### Other features

- Search the whole project (titles, text, synopses and notes) and click a result to open it.
- Save As makes a copy of the project somewhere else.
- Resize the binder and Inspector by dragging their edges; the editor gives up or takes the room, and always keeps at least 320 pixels. Double-click an edge to restore that panel's default width. The layout is remembered.
- Zoom the editor in and out.

### Keyboard shortcuts

| Shortcut | Action |
| --- | --- |
| Ctrl+S | Save |
| Ctrl+N | New document |
| Ctrl+O | Open project |
| Ctrl+F | Find |
| Ctrl+H | Find and replace |
| Ctrl+Shift+F | Search the project |
| Ctrl+5 | Take a snapshot |
| Ctrl+Shift+M | Add a comment |
| Ctrl+Shift+T | Typewriter mode |
| Ctrl+B / Ctrl+I / Ctrl+U | Bold / italic / underline |
| Ctrl+Alt+Enter | Insert a scene break |
| Ctrl+Shift+B | Show or hide the binder |
| Ctrl+Shift+I | Show or hide the Inspector |
| Ctrl+Shift+D | Duplicate |
| Ctrl+Shift+G | Open or close the relationship map |
| Ctrl+Shift+K | Open or close the place map |
| Ctrl+Shift+E | Open or close the sheets of everything |
| Ctrl+Shift+Y | Open or close the family tree |
| Ctrl+Shift+A | Open or close the maps of the world |
| F8 | The book, as it will be printed |
| Shift+F8 | The page of the book beside the text |
| F9 | The cover of the book |
| Ctrl+= / Ctrl+- | Zoom in / zoom out |
| Ctrl+Shift+P | Compile |
| F11 | Composition mode (Escape also leaves it) |
| Ctrl+, | Preferences |

## The .scri format

A `.scri` file is a ZIP archive with a version number, not a renamed text file. Inside it looks like this:

```
MyProject.scri
├── manifest.json        project id, name, format version, dates, template
├── documents/
│   ├── index.json       document order
│   └── <uuid>.json      one file per document: title, text, synopsis, notes, comments...
├── snapshots/
│   └── <doc>/<id>.json  snapshots of each document
└── metadata/
    ├── project.json     project preferences
    ├── stats.json       words written per day
    ├── dictionary.json  personal spelling dictionary
    ├── relationship-map.json  the relationship map
    ├── place-map.json   the place map
    ├── sheets.json      the types of sheet and their maps
    ├── atlas.json       the maps of the world
    ├── book.json        the design of the book
    └── cover.json       its cover
```

A few rules the code enforces, each covered by tests:

- Every project and document has a permanent unique id.
- Saving writes to a temporary file first, reads it back to check it, and only then replaces the original. The last few versions are kept in a `<name>.backups/` folder.
- Archives with dangerous paths (such as `..` or absolute paths) are refused.
- Files from a newer format version are refused without being changed. Files from older versions are upgraded in memory when opened, and the original is not rewritten until you save.
- No absolute paths are stored, so you can copy a project to another computer and open it there.

There is more detail in [docs/scri-format.md](docs/scri-format.md).

## How the code is organized

The folders are named after what the app does, not after the framework it uses. The rules and a tour are in [docs/architecture.md](docs/architecture.md).

```
ScribeForge/
├── src-tauri/src/           Rust core
│   ├── commands/            the commands the interface can call, one module per use case
│   ├── project/             documents, the rich-text model, tree operations
│   ├── storage/             reading, writing, checking and backing up .scri files
│   ├── templates/           the 30 project templates
│   ├── compile/             compiling to TXT, Markdown, HTML, DOCX, PDF and EPUB
│   ├── writing/             statistics, snapshots and diffs, spelling, find and replace
│   ├── organization/        labels, statuses, collections, links, timeline
│   ├── characters/          the characters of the story: names, colors, counting
│   ├── places/              the places of the story: names, colors, pictures, types
│   ├── relationships/       what is between the characters, or the places, and their maps
│   ├── sheets/              sheets of anything, with the types the user makes
│   ├── atlas/               the maps of the world and their journeys
│   ├── book/                the design of the book
│   ├── cover/               the cover of the book and its PDF
│   ├── fonts/               the installed fonts, to put them in a PDF
│   ├── updates/             new versions: looking, checking and installing
│   ├── scene_breaks/        the designs of scene breaks
│   ├── quotes/              the styles of quotes
│   ├── artwork/             the drawings of both, as SVG, PDF and PNG
│   ├── sync/                working from several computers
│   ├── import/              Scrivener import
│   ├── format_profiles.rs   writing format profiles and their compile settings
│   ├── settings.rs          global preferences and recent projects
│   ├── state.rs             app settings and the open project
│   └── errors.rs            error types sent to the interface
└── src/                     React interface
    ├── app/                 the application shell: view switch and title bar
    ├── features/            one folder per capability: binder, editor, workspace, sync...
    └── shared/              IPC calls to Rust (ipc/), translations (i18n/), icons and styles
```

The main ideas behind it:

- All the project logic lives in Rust. The interface only talks to it through the typed functions in `shared/ipc`, one module per backend domain.
- Text is stored as a simple JSON model of blocks, spans and formatting marks. It does not depend on how a particular editor library works inside, and it can later be exported to plain text, Markdown, HTML or Word.
- Global settings are kept apart from projects, in `%APPDATA%/com.scribeforge.app/settings.json`.
- Interface text is written in English and wrapped in `t("…")`; the English text is the key into `src/shared/i18n/es.ts`. When you add or change a text, add its Spanish line to `es.ts` and run `npm run i18n:check`, which also covers the template, profile and preset texts that come from Rust.

## Not done yet

- Attachments other than images, such as PDFs

## License

This is a private project. All code and artwork were made for it.
