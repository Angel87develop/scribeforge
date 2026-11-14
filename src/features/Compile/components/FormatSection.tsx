/// The top of the right column: output format, preset with its description,
/// title and author.

import type { CompileFormat } from "../../../shared/ipc";
import { t } from "../../../shared/i18n";
import { FORMATS } from "../lib/compileOptions";
import type { CompileForm } from "../hooks/useCompileForm";

export function FormatSection({ form }: { form: CompileForm }) {
    const { format, changeFormat, presets, presetLabel, settings, applyPreset, title, setTitle, authorName, setAuthorName } = form;
    if (!settings) return null;

    return (
        <>
            <div className="compile-grid">
                <label className="form-field">
                    <span className="form-field-label">{t("Format")}</span>
                    <select value={format} onChange={(e) => changeFormat(e.target.value as CompileFormat)}>
                        {FORMATS.map((f) => (
                            <option key={f.id} value={f.id}>
                                {t(f.label)}
                            </option>
                        ))}
                    </select>
                </label>
                <label className="form-field">
                    <span className="form-field-label">{t("Preset")}</span>
                    <select value={settings.preset} onChange={(e) => applyPreset(e.target.value)}>
                        {presets.map((p) => (
                            <option key={p.id} value={p.id}>
                                {presetLabel(p)}
                            </option>
                        ))}
                    </select>
                </label>
            </div>
            <p className="compile-preset-desc">{t(presets.find((p) => p.id === settings.preset)?.description ?? "")}</p>

            <div className="compile-grid">
                <label className="form-field">
                    <span className="form-field-label">{t("Title")}</span>
                    <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} />
                </label>
                <label className="form-field">
                    <span className="form-field-label">{t("Author")}</span>
                    <input
                        type="text"
                        value={authorName}
                        placeholder={t("Optional")}
                        onChange={(e) => setAuthorName(e.target.value)}
                    />
                </label>
            </div>

        </>
    );
}

/** Language code, for the formats that have one. */
export function LanguageField({ form }: { form: CompileForm }) {
    const { format, settings, set } = form;
    if (!settings || !(format === "epub" || format === "html")) return null;
    return (
        <label className="form-field">
            <span className="form-field-label">{t("Language code")}</span>
            <input type="text" value={settings.language} onChange={(e) => set("language", e.target.value)} placeholder={t("en, es, fr…")} />
        </label>
    );
}
