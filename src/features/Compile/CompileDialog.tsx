/// Compile dialog: export the manuscript (or any selection of documents) to
/// TXT, Markdown, HTML, DOCX, PDF or EPUB.
///
/// - Left: the Manuscript and Research trees with checkboxes (`ContentsPanel`).
/// - Right: format, preset and the settings it fills in (`FormatSection`,
///   `TextOptions`, `PageOptions`, `LanguageField`).
/// - Text formats can be previewed before writing the file.
///
/// The state and the compile itself live in `hooks/useCompileForm`. The last
/// format, preset and settings are remembered on this computer.

import "../../shared/styles/dialogs.css";
import { IconExport } from "../../shared/ui/Icons";
import { t } from "../../shared/i18n";
import type { DocumentMetaDto } from "../../shared/ipc";
import { useCompileForm } from "./hooks/useCompileForm";
import { ContentsPanel } from "./components/ContentsPanel";
import { FormatSection, LanguageField } from "./components/FormatSection";
import { TextOptions } from "./components/TextOptions";
import { PageOptions } from "./components/PageOptions";

interface Props {
    binder: DocumentMetaDto[];
    projectName: string;
    author: string | null;
    onClose: () => void;
    onError: (msg: string) => void;
    onCompiled: (path: string) => void;
}

export function CompileDialog(props: Props) {
    const form = useCompileForm(props);
    const { settings, paged, format, canPreview, runPreview, compile, busy, included, selectedDocs, preview } = form;

    return (
        <div className="overlay-root" onMouseDown={props.onClose}>
            <div className="dialog compile-dialog" onMouseDown={(e) => e.stopPropagation()}>
                <div className="dialog-header">
                    <IconExport size={18} />
                    <span className="dialog-title">{t("Compile")}</span>
                </div>
                <div className="compile-body">
                    <ContentsPanel form={form} />

                    <section className="compile-options">
                        {!settings ? (
                            <div className="compile-empty">{t("Loading presets…")}</div>
                        ) : (
                            <>
                                <FormatSection form={form} />
                                <TextOptions form={form} settings={settings} />
                                {paged && <PageOptions form={form} settings={settings} format={format} />}
                                <LanguageField form={form} />
                                {preview !== null && <pre className="compile-preview">{preview}</pre>}
                            </>
                        )}
                    </section>
                </div>
                <div className="dialog-footer">
                    {canPreview && (
                        <button type="button" disabled={!settings || selectedDocs.length === 0} onClick={runPreview}>
                            {t("Preview")}
                        </button>
                    )}
                    <span className="spacer" />
                    <button type="button" onClick={props.onClose}>
                        {t("Cancel")}
                    </button>
                    <button type="button" className="primary" disabled={!settings || busy || included.size === 0} onClick={compile}>
                        {busy ? t("Compiling…") : t("Compile…")}
                    </button>
                </div>
            </div>
        </div>
    );
}
