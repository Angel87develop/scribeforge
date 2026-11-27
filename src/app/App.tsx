/// ScribeForge application root.
///
/// Manages the top-level view state:
/// - "templates" — the Project Templates selector (shown on first run).
/// - "workspace" — the editor workspace (shown when a project is open).
/// - "welcome" — a minimal screen shown when the user cancels the selector
///   without a project open.

import { useState } from "react";
import { api } from "../shared/ipc";
import { ProjectTemplates } from "../features/Projects/ProjectTemplates";
import { Workspace } from "../features/Workspace/Workspace";
import { IconPlus } from "../shared/ui/Icons";
import { t, useLanguage } from "../shared/i18n";

type View = "templates" | "workspace" | "welcome";

export default function App() {
    const [view, setView] = useState<View>("templates");
    // The templates screen opens with the Scrivener import dialog.
    const [importing, setImporting] = useState(false);
    // Changing the language renders the whole tree again from here.
    useLanguage();

    if (view === "templates") {
        return (
            <ProjectTemplates
                startImport={importing}
                onProjectOpened={() => {
                    setImporting(false);
                    setView("workspace");
                }}
                onCancel={() => {
                    setImporting(false);
                    setView("welcome");
                }}
            />
        );
    }

    if (view === "workspace") {
        return (
            <Workspace
                onBackToTemplates={(intent) => {
                    setImporting(intent === "import");
                    setView("templates");
                }}
            />
        );
    }

    // Welcome / idle screen: an empty desk with the wordmark set large.
    return (
        <div className="welcome-root">
            <div className="welcome-block">
                <div className="welcome-title">
                    <span className="welcome-mark" aria-hidden="true">¶</span>
                    Scribe<em>Forge</em>
                </div>
                <div className="welcome-text">
                    {t("No project is open. Create a new project or open an existing one to begin writing.")}
                </div>
                <div className="welcome-actions">
                    <button className="primary" onClick={() => setView("templates")}>
                        <IconPlus size={15} /> {t("New Project")}
                    </button>
                    <button className="subtle" onClick={() => api.quitApp()}>{t("Quit")}</button>
                </div>
            </div>
        </div>
    );
}
