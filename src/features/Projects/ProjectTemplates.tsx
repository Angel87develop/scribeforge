/// Project Templates selector — the first-run and new-project window.
///
/// Layout: left category index, centre shelf of template title pages, right
/// preview set as a title page, bottom action bar (Open Recent, Open Existing
/// File, Import from Scrivener, Cancel, Open).

import { useCallback, useEffect, useMemo, useState } from "react";
import { api, type CategoryDto, type OpenProjectResult, type TemplatePreview } from "../../shared/ipc";
import { usePreferences } from "../Preferences/preferences";
import {
    IconClock,
    IconClose,
    IconImport,
    IconOpen,
    IconPlus,
} from "../../shared/ui/Icons";
import { CreateProjectDialog } from "./CreateProjectDialog";
import { ImportScrivenerDialog } from "./ImportScrivenerDialog";
import { RecentProjectsDialog } from "./RecentProjectsDialog";
import { SyncTip, useGuardedOpen } from "../Sync Dialogs";
import { useUpdates } from "../Updates/updates";
import "./templates.css";
import { t, tn } from "../../shared/i18n";

type Status = { kind: "idle" } | { kind: "busy"; message: string } | { kind: "error"; message: string } | { kind: "success"; message: string };

interface Props {
    onProjectOpened: () => void;
    /** Open the Scrivener import dialog right away (File → Import from Scrivener). */
    startImport?: boolean;
    onCancel: () => void;
}

export function ProjectTemplates({ onProjectOpened, onCancel, startImport = false }: Props) {
    const [categories, setCategories] = useState<CategoryDto[]>([]);
    const [activeCategory, setActiveCategory] = useState("getting-started");
    const [templates, setTemplates] = useState<TemplatePreview[]>([]);
    const [selectedTemplate, setSelectedTemplate] = useState<TemplatePreview | null>(null);
    const [status, setStatus] = useState<Status>({ kind: "idle" });
    const [overlay, setOverlay] = useState<null | "recent" | "create" | "import">(startImport ? "import" : null);
    const [defaultDir, setDefaultDir] = useState("");
    const { prefs, save: savePrefs } = usePreferences();
    const updates = useUpdates();

    const opened = useCallback(
        (result: OpenProjectResult) => {
            setStatus({ kind: "success", message: t("Opened {name}", { name: result.manifest.name }) });
            onProjectOpened();
        },
        [onProjectOpened],
    );
    const failed = useCallback((message: string) => setStatus({ kind: "error", message }), []);
    // Asks first when another computer has the project open or is still
    // syncing a newer version.
    const cancelled = useCallback(() => setStatus({ kind: "idle" }), []);
    const guarded = useGuardedOpen(opened, failed, cancelled);

    // Load categories on mount.
    useEffect(() => {
        api.listCategories().then(setCategories).catch((e) => {
            setStatus({ kind: "error", message: t("Failed to load categories: {error}", { error: String(e) }) });
        });
    }, []);

    // Load templates whenever the active category changes.
    useEffect(() => {
        setStatus({ kind: "idle" });
        setSelectedTemplate(null);
        api.listTemplates(activeCategory)
            .then(setTemplates)
            .catch((e) => {
                setTemplates([]);
                setStatus({ kind: "error", message: t("Failed to load templates: {error}", { error: String(e) }) });
            });
    }, [activeCategory]);

    // Resolve a sensible default project directory (Documents/ScribeForge).
    useEffect(() => {
        api.getDefaultProjectDir()
            .then(setDefaultDir)
            .catch(() => setDefaultDir(""));
    }, []);

    const activeCat = useMemo(
        () => categories.find((c) => c.id === activeCategory),
        [categories, activeCategory],
    );

    const handleOpen = () => {
        if (!selectedTemplate) {
            setStatus({ kind: "error", message: t("Select a template first.") });
            return;
        }
        setOverlay("create");
    };

    const handleOpenExisting = async () => {
        setStatus({ kind: "busy", message: t("Opening file dialog…") });
        try {
            const path = await api.pickProjectFile();
            setStatus(path ? { kind: "busy", message: t("Opening project…") } : { kind: "idle" });
            if (path) await guarded.request(path);
        } catch (e) {
            setStatus({ kind: "error", message: t("Failed to open project: {error}", { error: String(e) }) });
        }
    };

    const handleOpenRecentPath = async (path: string) => {
        setStatus({ kind: "busy", message: t("Opening project…") });
        setOverlay(null);
        await guarded.request(path);
    };

    /** First-run tip: make a cloud folder the place for new projects. */
    const chooseProjectsFolder = async () => {
        try {
            const dir = await api.pickDirectory(t("Default folder for new projects"));
            if (!dir || !prefs) return;
            const stored = await savePrefs({ ...prefs, default_project_dir: dir });
            setDefaultDir(stored.default_project_dir || dir);
        } catch (e) {
            setStatus({ kind: "error", message: String(e) });
        }
    };

    const handleCreated = () => {
        setOverlay(null);
        setStatus({ kind: "success", message: t("Project created.") });
        onProjectOpened();
    };

    const categoryLabel = (id: string) =>
        t(categories.find((c) => c.id === id)?.label ?? id.replace(/-/g, " "));

    return (
        <div className="templates-root">
            {/* Body */}
            <div className="templates-body">
                {/* Sidebar */}
                <div className="templates-sidebar">
                    <div className="templates-sidebar-title">{t("New Project")}</div>
                    {categories.map((cat) => {
                        const count = cat.id === activeCategory ? templates.length : null;
                        return (
                            <div
                                key={cat.id}
                                className={`category-item${cat.id === activeCategory ? " active" : ""}`}
                                onClick={() => setActiveCategory(cat.id)}
                                title={t(cat.description)}
                            >
                                <span className="cat-label">{t(cat.label)}</span>
                                {count !== null && <span className="cat-count">{count}</span>}
                            </div>
                        );
                    })}
                </div>

                {/* Centre: template grid */}
                <div className="templates-center">
                    <div className="templates-center-header">
                        <div className="templates-center-title">
                            {activeCat ? t(activeCat.label) : t("Templates")}
                        </div>
                        {activeCat && (
                            <div className="templates-center-desc">{t(activeCat.description)}</div>
                        )}
                    </div>
                    <SyncTip onChooseFolder={chooseProjectsFolder} />
                    <div className="templates-grid-scroll">
                        {templates.length === 0 ? (
                            <div className="templates-none">{t("No templates in this category.")}</div>
                        ) : (
                            <div className="templates-grid">
                                {templates.map((tpl) => {
                                    const isSelected = selectedTemplate?.id === tpl.id;
                                    return (
                                        <div
                                            key={tpl.id}
                                            className={`template-card${isSelected ? " selected" : ""}`}
                                            onClick={() => setSelectedTemplate(tpl)}
                                            onDoubleClick={() => {
                                                setSelectedTemplate(tpl);
                                                setOverlay("create");
                                            }}
                                        >
                                            {/* A small title page: the template set like a book. */}
                                            <div className="template-cover">
                                                <span className="template-cover-kicker">{categoryLabel(tpl.category)}</span>
                                                <span className="template-card-name">{t(tpl.name)}</span>
                                                <span className="template-cover-rule" />
                                                <span className={`template-card-badge${tpl.has_starter_content ? "" : " empty"}`}>
                                                    {tpl.has_starter_content ? t("Includes sample content") : t("Empty")}
                                                </span>
                                            </div>
                                            <div className="template-card-desc">{t(tpl.description)}</div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                </div>

                {/* Right: preview pane */}
                <div className="templates-preview">
                    {selectedTemplate ? (
                        <div className="templates-preview-sheet" key={selectedTemplate.id}>
                            <div className="templates-preview-header">
                                <div className="templates-preview-category">{categoryLabel(selectedTemplate.category)}</div>
                                <div className="templates-preview-name">{t(selectedTemplate.name)}</div>
                                <div className="templates-preview-lead">{t(selectedTemplate.description)}</div>
                            </div>
                            <div className="templates-preview-section">
                                <div className="templates-preview-label">{t("Preview")}</div>
                                <div className="templates-preview-text">{t(selectedTemplate.preview)}</div>
                            </div>
                            <div className="templates-preview-section">
                                <div className="templates-preview-label">{t("Starter Content")}</div>
                                <div className="templates-preview-text">
                                    {selectedTemplate.has_starter_content
                                        ? t("This template creates sample documents you can edit or delete.")
                                        : t("This template creates an empty project structure.")}
                                </div>
                            </div>
                        </div>
                    ) : (
                        <div className="templates-preview-empty">
                            {t("Select a template to see its preview.")}
                        </div>
                    )}
                </div>
            </div>

            {/* Bottom action bar */}
            <div className="templates-actions">
                <div className="btn-group">
                    <button className="subtle" onClick={() => setOverlay("recent")}>
                        <IconClock size={15} /> {t("Open Recent")}
                    </button>
                    <button className="subtle" onClick={handleOpenExisting}>
                        <IconOpen size={15} /> {t("Open Existing File")}
                    </button>
                    <button className="subtle" onClick={() => setOverlay("import")}>
                        <IconImport size={15} /> {t("Import from Scrivener")}
                    </button>
                </div>
                <div className="spacer" />
                <button className="subtle" onClick={onCancel}>
                    <IconClose size={15} /> {t("Cancel")}
                </button>
                <button
                    className="primary"
                    disabled={!selectedTemplate || status.kind === "busy"}
                    onClick={handleOpen}
                >
                    <IconPlus size={15} /> {t("Open")}
                </button>
            </div>

            {/* Status bar */}
            <div className="status-bar">
                {status.kind === "busy" && (
                    <>
                        <div className="spinner" />
                        <span className="status-message">{status.message}</span>
                    </>
                )}
                {status.kind === "error" && (
                    <span className="status-message status-error">{status.message}</span>
                )}
                {status.kind === "success" && (
                    <span className="status-message status-success">{status.message}</span>
                )}
                {status.kind === "idle" && (
                    <span className="status-message">
                        {tn(templates.length, "{n} template available", "{n} templates available")}
                    </span>
                )}
                <span>ScribeForge {updates.status?.version}</span>
            </div>

            {/* Overlays */}
            {overlay === "recent" && (
                <RecentProjectsDialog
                    onOpen={handleOpenRecentPath}
                    onClose={() => setOverlay(null)}
                />
            )}
            {guarded.dialog}
            {overlay === "import" && (
                <ImportScrivenerDialog
                    defaultDir={defaultDir}
                    onDone={() => {
                        setOverlay(null);
                        onProjectOpened();
                    }}
                    onCancel={() => setOverlay(null)}
                />
            )}
            {overlay === "create" && selectedTemplate && (
                <CreateProjectDialog
                    template={selectedTemplate}
                    defaultDir={defaultDir}
                    onCreated={handleCreated}
                    onCancel={() => setOverlay(null)}
                />
            )}
        </div>
    );
}
