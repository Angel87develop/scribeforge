/// The "Text" options: font, size, spacing, indent, alignment, separators and
/// which titles become headings.

import type { CompileSettings } from "../../../shared/ipc";
import { t } from "../../../shared/i18n";
import type { CompileForm } from "../hooks/useCompileForm";
import { useFonts } from "../hooks/useFonts";
import { CompileCheck } from "./CompileCheck";

export function TextOptions({ form, settings }: { form: CompileForm; settings: CompileSettings }) {
    const { set } = form;
    const fonts = useFonts();
    return (
        <fieldset className="compile-fieldset">
            <legend>{t("Text")}</legend>
            <div className="compile-grid three">
                <label className="form-field">
                    <span className="form-field-label">{t("Font")}</span>
                    <select value={settings.font_family} onChange={(e) => set("font_family", e.target.value)}>
                        {[...new Set([settings.font_family, ...fonts])].map((f) => (
                            <option key={f} value={f}>
                                {f}
                            </option>
                        ))}
                    </select>
                </label>
                <label className="form-field">
                    <span className="form-field-label">{t("Size (pt)")}</span>
                    <input
                        type="number"
                        min={6}
                        max={48}
                        step={0.5}
                        value={settings.font_size}
                        onChange={(e) => set("font_size", Number(e.target.value) || 12)}
                    />
                </label>
                <label className="form-field">
                    <span className="form-field-label">{t("Line spacing")}</span>
                    <select value={String(settings.line_spacing)} onChange={(e) => set("line_spacing", Number(e.target.value))}>
                        {[...new Set([settings.line_spacing, 1, 1.15, 1.3, 1.5, 2])]
                            .sort((a, b) => a - b)
                            .map((v) => (
                                <option key={v} value={String(v)}>
                                    {v === 1 ? t("Single") : v === 2 ? t("Double") : v}
                                </option>
                            ))}
                    </select>
                </label>
                <label className="form-field">
                    <span className="form-field-label">{t("First-line indent (in)")}</span>
                    <input
                        type="number"
                        min={0}
                        max={3}
                        step={0.1}
                        value={settings.first_line_indent}
                        onChange={(e) => set("first_line_indent", Number(e.target.value) || 0)}
                    />
                </label>
                <label className="form-field">
                    <span className="form-field-label">{t("Alignment")}</span>
                    <select value={settings.alignment} onChange={(e) => set("alignment", e.target.value as CompileSettings["alignment"])}>
                        <option value="left">{t("Left")}</option>
                        <option value="justify">{t("Justified")}</option>
                    </select>
                </label>
                <label className="form-field">
                    <span className="form-field-label">{t("Space before (pt)")}</span>
                    <input
                        type="number"
                        min={0}
                        max={72}
                        value={settings.paragraph_spacing_before}
                        onChange={(e) => set("paragraph_spacing_before", Number(e.target.value) || 0)}
                    />
                </label>
                <label className="form-field">
                    <span className="form-field-label">{t("Space after (pt)")}</span>
                    <input
                        type="number"
                        min={0}
                        max={72}
                        value={settings.paragraph_spacing}
                        onChange={(e) => set("paragraph_spacing", Number(e.target.value) || 0)}
                    />
                </label>
                <label className="form-field">
                    <span className="form-field-label">{t("Scene separator")}</span>
                    <input
                        type="text"
                        value={settings.separator}
                        placeholder={t("Blank line")}
                        onChange={(e) => set("separator", e.target.value)}
                    />
                </label>
                <label className="form-field">
                    <span className="form-field-label">{t("Chapter title size (pt)")}</span>
                    <input
                        type="number"
                        min={0}
                        max={72}
                        value={settings.chapter_title_size}
                        placeholder={t("Automatic")}
                        onChange={(e) => set("chapter_title_size", Number(e.target.value) || 0)}
                    />
                </label>
            </div>
            <div className="compile-checks">
                <CompileCheck label={t("Folder titles as chapter headings")} value={settings.folder_titles} onChange={(v) => set("folder_titles", v)} />
                <CompileCheck label={t("Document titles as headings")} value={settings.document_titles} onChange={(v) => set("document_titles", v)} />
                <CompileCheck label={t("Titles in capitals")} value={settings.uppercase_titles} onChange={(v) => set("uppercase_titles", v)} />
                <CompileCheck label={t("Keep bold, italics and underline")} value={settings.keep_formatting} onChange={(v) => set("keep_formatting", v)} />
                {settings.alignment === "justify" && (form.format !== "pdf" || settings.language.toLowerCase().startsWith("es")) && (
                    <CompileCheck label={t("Cut words at the end of the lines")} value={settings.hyphenate} onChange={(v) => set("hyphenate", v)} />
                )}
                <CompileCheck label={t("Scene breaks with their style")} value={settings.scene_break_designs} onChange={(v) => set("scene_break_designs", v)} />
                <CompileCheck label={t("Quotes with their style")} value={settings.quote_designs} onChange={(v) => set("quote_designs", v)} />
                <CompileCheck label={t("Title page")} value={settings.title_page} onChange={(v) => set("title_page", v)} />
            </div>
        </fieldset>
    );
}
