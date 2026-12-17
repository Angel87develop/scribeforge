/// Workspace: the main editing surface when a project is open.
///
/// Layout (top to bottom, left to right):
///   MenuBar
///   Toolbar
///   +---- Binder | SplitEditor | (Book page) | Inspector ----+
///   Status bar
///
/// This file only composes the workspace: state and behaviour live in
/// `hooks/`, the presentational pieces in `components/`, the menu definitions
/// in `menus.ts`.
///
/// When text changes outside the editors (find and replace, restoring a
/// snapshot), pending edits are saved first and `reloadToken` is bumped so
/// every pane reloads what it shows.

import { lazy, Suspense, useCallback, useEffect, useMemo } from "react";
import { api, type AnyMap, type DocumentMetaDto } from "../../shared/ipc";
import { usePreferences } from "../Preferences/preferences";
import { resetSpellcheck } from "../Editor/Spellcheck";
import { OrganizationProvider } from "../Organization/organization";
import { CharactersProvider } from "../Characters/characters";
import { SheetsProvider } from "../Sheets/sheets";
import { SceneBreakContext } from "../Scene Breaks/sceneBreaks";
import { forgetTextImages } from "../Text Images/lib/imageStore";
import { Binder } from "../Binder/Binder";
import { Composition } from "../Composition/Composition";
import { PomodoroNotice } from "../Pomodoro/Pomodoro";
import type { MapProps } from "../Relationship Map/StoryMap";
import { Inspector } from "../Inspector/Inspector";
import { SplitEditor } from "../Editor/SplitEditor";
import type { TextPlace } from "../Editor/textPlace";
import { MenuBar } from "./MenuBar";
import { Toolbar } from "./Toolbar";
import { t } from "../../shared/i18n";
import { beforeLeaving } from "../../shared/leaving";
import "./workspace.css";
import {
    BINDER_DEFAULT_WIDTH,
    BOOK_DEFAULT_WIDTH,
    INSPECTOR_DEFAULT_WIDTH,
    PANEL_MIN_WIDTH,
} from "./model";
import { buildMenus, computeDisabledActions } from "./menus";
import { useWritingGoals } from "./hooks/useWritingGoals";
import { useEditorRegistry } from "./hooks/useEditorRegistry";
import { usePanelLayout } from "./hooks/usePanelLayout";
import { useWorkspaceDialogs } from "./hooks/useWorkspaceDialogs";
import { useProjectState } from "./hooks/useProjectState";
import { useSyncSession } from "./hooks/useSyncSession";
import { useSaving } from "./hooks/useSaving";
import { useProjectSearch } from "./hooks/useProjectSearch";
import { useQuotePanel } from "./hooks/useQuotePanel";
import { useSceneBreakMenu } from "./hooks/useSceneBreakMenu";
import { useWorkspaceActions } from "./hooks/useWorkspaceActions";
import { useKeyboardShortcuts } from "./hooks/useKeyboardShortcuts";
import { Overlays } from "./components/Overlays";
import { SearchOverlay } from "./components/SearchOverlay";
import { SyncBanners } from "./components/SyncBanners";
import { StatusBar } from "./components/StatusBar";
import { WorkspaceDialogs } from "./components/WorkspaceDialogs";

/** A side panel at its chosen width. When the window has no room for it,
 *  the panels give way (down to PANEL_MIN_WIDTH) before the page does. */
function sidePanel(width: number): React.CSSProperties {
    return { width: `${width}px`, flex: "0 1 auto", minWidth: PANEL_MIN_WIDTH, height: "100%", display: "flex" };
}

const BookBeside = lazy(() => import("../Book View/BookBeside").then((m) => ({ default: m.BookBeside })));

interface Props {
    /** "import" opens the Scrivener import dialog there. */
    onBackToTemplates: (intent?: "import") => void;
}

export function Workspace({ onBackToTemplates }: Props) {
    const { prefs, save: savePrefs } = usePreferences();
    const dialogs = useWorkspaceDialogs();
    const panels = usePanelLayout();
    const editors = useEditorRegistry();
    const writingGoals = useWritingGoals();

    const proj = useProjectState({
        pendingSavesRef: editors.pendingSavesRef,
        scheduleGoals: writingGoals.scheduleGoals,
        refreshGoals: writingGoals.refreshGoals,
    });
    const sync = useSyncSession({
        prefs,
        flushEditors: editors.flushEditors,
        refresh: proj.refresh,
        textReplaced: proj.textReplaced,
        setProject: proj.setProject,
        setStatus: proj.setStatus,
        setError: proj.setError,
    });
    const { save } = useSaving({
        prefs,
        editorApisRef: editors.editorApisRef,
        setProject: proj.setProject,
        setStatus: proj.setStatus,
        setError: proj.setError,
        handleExternalChange: sync.handleExternalChange,
    });
    const search = useProjectSearch(proj.setError);

    const selected: DocumentMetaDto | null = proj.binder.find((d) => d.id === proj.selectedId) ?? null;
    const hasEditor = proj.selectedId !== null && (proj.selectedKind === "document" || proj.selectedKind === "research");
    const disabledActions = useMemo(
        () => computeDisabledActions(proj.selectedId, selected, hasEditor),
        [proj.selectedId, selected, hasEditor],
    );
    const sceneBreak = proj.project?.scene_break ?? "";
    const sceneBreakMenu = useSceneBreakMenu({
        design: sceneBreak,
        editorApisRef: editors.editorApisRef,
        focusedPaneRef: editors.focusedPaneRef,
        setProject: proj.setProject,
        setStatus: proj.setStatus,
        setError: proj.setError,
    });
    const quotePanel = useQuotePanel({
        editorApisRef: editors.editorApisRef,
        focusedPaneRef: editors.focusedPaneRef,
        setStatus: proj.setStatus,
    });
    const menus = useMemo(
        () =>
            buildMenus({
                binderOpen: panels.binderOpen,
                inspectorOpen: panels.inspectorOpen,
                bookOpen: panels.bookOpen,
                hasEditor,
                typewriterOn: !!prefs?.editor.typewriter_mode,
                disabledActions,
                sceneBreak: sceneBreakMenu,
                quotePanel,
            }),
        [panels.binderOpen, panels.inspectorOpen, panels.bookOpen, hasEditor, prefs, disabledActions, sceneBreakMenu, quotePanel],
    );

    const action = useWorkspaceActions({
        onBackToTemplates,
        project: proj.project,
        binder: proj.binder,
        selectedId: proj.selectedId,
        readOnly: sync.readOnly,
        compositionOpen: dialogs.compositionOpen,
        prefs,
        savePrefs,
        editorApisRef: editors.editorApisRef,
        focusedPaneRef: editors.focusedPaneRef,
        flushEditors: editors.flushEditors,
        save,
        closeThen: sync.closeThen,
        refresh: proj.refresh,
        selectDoc: proj.selectDoc,
        setExpanded: proj.setExpanded,
        setSelectedId: proj.setSelectedId,
        setSelectedKind: proj.setSelectedKind,
        setReloadToken: proj.setReloadToken,
        setError: proj.setError,
        setStatus: proj.setStatus,
        panels,
        dialogs,
        setSearchOpen: search.setSearchOpen,
    });
    useKeyboardShortcuts(action, dialogs.compositionOpen, dialogs.map !== null || dialogs.bookOpen || dialogs.coverOpen);

    const { flushEditors } = editors;
    useEffect(() => beforeLeaving(flushEditors), [flushEditors]);
    const { setMap } = dialogs;
    const openMap = useCallback(
        async (about: AnyMap, focus: string | null = null) => {
            await flushEditors();
            setMap((now) => ({ about, focus, from: now?.about === "library" ? now.about : undefined }));
        },
        [flushEditors, setMap],
    );
    const map = dialogs.map?.about;

    /** From a page of the book to the text. */
    const goToPlace = useCallback(
        (place: TextPlace) => {
            dialogs.setBookOpen(false);
            if (!editors.goToPlace(place)) proj.selectDoc(place.doc, proj.binder.find((d) => d.id === place.doc)?.kind ?? "document");
        },
        [editors.goToPlace, proj.binder, proj.selectDoc],
    );

    // Load the project and its side information once, when the workspace opens.
    useEffect(() => {
        proj.refresh();
        writingGoals.refreshGoals();
        sync.refreshSyncStatus();
        api.getSpelling()
            .then((s) => resetSpellcheck(s.language !== "off"))
            .catch(() => undefined);
        sync.loadConflictCopies();
        return forgetTextImages;
    }, []);

    if (!proj.project) {
        return (
            <div className="ws-loading">
                {proj.error ? <div className="ws-error">{proj.error}</div> : <div>{t("Loading project…")}</div>}
            </div>
        );
    }
    const project = proj.project;
    const changed = () => proj.setProject((p) => (p && !p.dirty ? { ...p, dirty: true } : p));

    const mapProps: MapProps = {
        project,
        binder: proj.binder,
        focus: dialogs.map?.focus ?? null,
        readOnly: sync.readOnly,
        reloadToken: proj.reloadToken,
        flushRef: editors.flushMapRef,
        error: proj.error,
        onChanged: changed,
        onSave: save,
        onError: proj.setError,
        onClose: async (sheets, open) => {
            const from = open ? undefined : dialogs.map?.from;
            dialogs.setMap(from ? { about: from, focus: null } : null);
            if (sheets) {
                await proj.refresh();
                proj.textReplaced();
            }
            if (open) proj.selectDoc(open, proj.binder.find((d) => d.id === open)?.kind ?? "document");
        },
    };

    return (
        <OrganizationProvider onError={proj.setError} onSaved={proj.refresh}>
            <CharactersProvider
                binder={proj.binder}
                selectedId={proj.selectedId}
                pendingSavesRef={editors.pendingSavesRef}
                onRefresh={proj.refresh}
                onError={proj.setError}
            >
                <SheetsProvider binder={proj.binder} onRefresh={proj.refresh} onError={proj.setError} onOpenMap={openMap}>
                    <SceneBreakContext.Provider value={sceneBreak}>
                        <div className="ws-root">
                            <MenuBar menus={menus} onAction={action} />
                            <Toolbar onAction={action} disabledActions={disabledActions} inspectorOpen={panels.inspectorOpen} />

                            <SyncBanners
                                readOnly={sync.readOnly}
                                openElsewhere={sync.openElsewhere}
                                newVersionFrom={sync.newVersionFrom}
                                onTakeOver={sync.takeOver}
                                onReload={(device) => sync.reloadFromOtherComputer(device).catch((e) => proj.setError(String(e)))}
                            />

                            <div className="ws-body" style={{ fontSize: `${panels.zoom}em` }}>
                                {panels.binderOpen && (
                                    <>
                                        <div style={sidePanel(panels.binderWidth)}>
                                            <Binder
                                                binder={proj.binder}
                                                selectedId={proj.selectedId}
                                                expanded={proj.expanded}
                                                onSelect={proj.selectDoc}
                                                onToggle={proj.toggleExpand}
                                                onRefresh={proj.refresh}
                                                onError={proj.setError}
                                                onOpenMap={openMap}
                                            />
                                        </div>
                                        <div
                                            className="binder-resizer"
                                            title={t("Drag to resize · double-click to restore")}
                                            onMouseDown={panels.startResize("binder")}
                                            onDoubleClick={() => panels.setBinderWidth(BINDER_DEFAULT_WIDTH)}
                                        />
                                    </>
                                )}

                                <SplitEditor
                                    binder={proj.binder}
                                    selectedId={proj.selectedId}
                                    onSelect={(id, kind) => {
                                        proj.setSelectedId(id);
                                        proj.setSelectedKind(kind);
                                    }}
                                    onContentChanged={proj.handleContentChanged}
                                    onTitleChanged={proj.handleTitleChanged}
                                    onRefresh={proj.refresh}
                                    onError={proj.setError}
                                    registerEditorApi={editors.registerEditorApi}
                                    onPaneFocused={editors.onPaneFocused}
                                    suspended={dialogs.compositionOpen}
                                    readOnly={sync.readOnly}
                                    reloadToken={proj.reloadToken}
                                    toolbarExtra={
                                        <button
                                            className={`split-tb-btn${prefs?.editor.typewriter_mode ? " active" : ""}`}
                                            title={t("Typewriter mode: keep the current line in the middle (Ctrl+Shift+T)")}
                                            aria-pressed={!!prefs?.editor.typewriter_mode}
                                            onClick={() => action("toggle-typewriter")}
                                        >
                                            {t("Typewriter")}
                                        </button>
                                    }
                                />

                                {panels.bookOpen && (
                                    <>
                                        <div
                                            className="inspector-resizer"
                                            title={t("Drag to resize · double-click to restore")}
                                            onMouseDown={panels.startResize("book")}
                                            onDoubleClick={() => panels.setBookWidth(BOOK_DEFAULT_WIDTH)}
                                        />
                                        <div style={sidePanel(panels.bookWidth)}>
                                            <Suspense fallback={null}>
                                                <BookBeside
                                                    binder={proj.binder}
                                                    reloadToken={proj.reloadToken}
                                                    settled={editors.settled}
                                                    getPlace={editors.getPlace}
                                                    onChanged={changed}
                                                    onError={proj.setError}
                                                    onGo={goToPlace}
                                                    onOpen={() => action("book-view")}
                                                    onClose={() => action("book-beside")}
                                                />
                                            </Suspense>
                                        </div>
                                    </>
                                )}

                                {panels.inspectorOpen && (
                                    <div
                                        className="inspector-resizer"
                                        title={t("Drag to resize · double-click to restore")}
                                        onMouseDown={panels.startResize("inspector")}
                                        onDoubleClick={() => panels.setInspectorWidth(INSPECTOR_DEFAULT_WIDTH)}
                                    />
                                )}
                                {/* Hidden rather than unmounted: it comes back on the same
                                    tab, with any text still waiting to be saved. */}
                                <div
                                    id="inspector-panel"
                                    style={{
                                        ...sidePanel(panels.inspectorWidth),
                                        display: panels.inspectorOpen ? "flex" : "none",
                                    }}
                                >
                                    <Inspector
                                        documentId={proj.selectedId}
                                        meta={selected}
                                        onError={proj.setError}
                                        onMetaChanged={proj.refresh}
                                        reloadToken={proj.reloadToken}
                                        flushEditors={editors.flushEditors}
                                        onDocumentRestored={async () => {
                                            await proj.refresh();
                                            proj.textReplaced();
                                            proj.setStatus(t("Snapshot restored. The previous text was kept as a snapshot."));
                                        }}
                                        onOpenDocument={(id) => {
                                            const kind = proj.binder.find((d) => d.id === id)?.kind ?? "document";
                                            proj.selectDoc(id, kind);
                                        }}
                                        binder={proj.binder}
                                    />
                                </div>
                            </div>

                            <StatusBar
                                project={project}
                                binder={proj.binder}
                                selected={selected}
                                error={proj.error}
                                status={proj.status}
                                goals={writingGoals.goals}
                                readOnly={sync.readOnly}
                                openElsewhere={sync.openElsewhere}
                                syncStatus={sync.syncStatus}
                                onOpenTargets={() => action("project-targets")}
                            />

                            <PomodoroNotice />
                            {dialogs.compositionOpen && selected && (
                                <Composition
                                    target={selected}
                                    binder={proj.binder}
                                    onContentChanged={proj.handleContentChanged}
                                    registerEditorApi={editors.registerEditorApi}
                                    onExit={() => dialogs.setCompositionOpen(false)}
                                    onError={proj.setError}
                                />
                            )}

                            <Overlays
                                map={map}
                                mapProps={mapProps}
                                onRefresh={proj.refresh}
                                onOpenMap={openMap}
                                book={
                                    dialogs.bookOpen
                                        ? {
                                              settled: editors.settled,
                                              getPlace: editors.getPlace,
                                              onGo: goToPlace,
                                              onBeside: () => action("book-beside"),
                                              onCover: () => action("cover"),
                                              onClose: () => dialogs.setBookOpen(false),
                                          }
                                        : null
                                }
                                cover={dialogs.coverOpen ? { settled: editors.settled, onClose: () => dialogs.setCoverOpen(false) } : null}
                            />

                            <WorkspaceDialogs
                                project={project}
                                binder={proj.binder}
                                selectedId={proj.selectedId}
                                selected={selected}
                                dialogs={dialogs}
                                conflict={sync.conflict}
                                conflictCopies={sync.conflictCopies}
                                flushEditors={editors.flushEditors}
                                refresh={proj.refresh}
                                textReplaced={proj.textReplaced}
                                selectDoc={proj.selectDoc}
                                setStatus={proj.setStatus}
                                setError={proj.setError}
                                setGoals={writingGoals.setGoals}
                                setProject={proj.setProject}
                                onConflictDone={sync.conflictDone}
                                onReviewCopy={sync.reviewConflictCopy}
                                onIgnoreCopies={sync.ignoreConflictCopies}
                            />

                            {search.searchOpen && (
                                <SearchOverlay
                                    query={search.searchQuery}
                                    onQuery={search.changeQuery}
                                    hits={search.searchHits}
                                    onClose={() => search.setSearchOpen(false)}
                                    onOpen={(id) => {
                                        search.setSearchOpen(false);
                                        proj.selectDoc(id, "document");
                                    }}
                                />
                            )}
                        </div>
                    </SceneBreakContext.Provider>
                </SheetsProvider>
            </CharactersProvider>
        </OrganizationProvider>
    );
}
