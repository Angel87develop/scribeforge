/// The "Page" options, shown for the formats that have pages (PDF, Word):
/// paper, margins, header, chapter breaks and page numbers.

import type { CompileFormat, CompileSettings } from "../../../shared/ipc";
import { t } from "../../../shared/i18n";
import type { CompileForm } from "../hooks/useCompileForm";
import { PAGE_SIZES } from "../lib/compileOptions";
import { CompileCheck } from "./CompileCheck";

export function PageOptions({ form, settings, format }: { form: CompileForm; settings: CompileSettings; format: CompileFormat }) {
    const { set } = form;
    return (
        <fieldset className="compile-fieldset">
            <legend>{t("Page")}</legend>
            <div className="compile-grid three">
                <label className="form-field">
                    <span className="form-field-label">{t("Paper")}</span>
                    <select value={settings.page_size} onChange={(e) => set("page_size", e.target.value as CompileSettings["page_size"])}>
                        {PAGE_SIZES.map((size) => (
                            <option key={size.id} value={size.id}>
                                {t(size.label)}
                            </option>
                        ))}
                    </select>
                </label>
                <label className="form-field">
                    <span className="form-field-label">{t("Margins (in)")}</span>
                    <input
                        type="number"
                        min={0.25}
                        max={3}
                        step={0.05}
                        value={Math.round(settings.margin * 100) / 100}
                        onChange={(e) => set("margin", Number(e.target.value) || 1)}
                    />
                </label>
                <label className="form-field">
                    <span className="form-field-label">{settings.facing_pages ? t("Inner margin (in)") : t("Left margin (in)")}</span>
                    <input
                        type="number"
                        min={0.25}
                        max={3}
                        step={0.05}
                        value={Math.round(settings.margin_left * 100) / 100}
                        onChange={(e) => set("margin_left", Number(e.target.value) || 1)}
                    />
                </label>
            </div>
            <label className="form-field">
                <span className="form-field-label">{t("Header")}</span>
                <input
                    type="text"
                    value={settings.header_text}
                    placeholder={t("None")}
                    maxLength={200}
                    onChange={(e) => set("header_text", e.target.value)}
                />
            </label>
            <div className="compile-checks">
                <CompileCheck
                    label={t("Each chapter on a new page")}
                    value={settings.page_break_before_chapters}
                    onChange={(v) => set("page_break_before_chapters", v)}
                />
                <CompileCheck label={t("Page numbers")} value={settings.page_numbers} onChange={(v) => set("page_numbers", v)} />
                <CompileCheck label={t("Printed on both sides")} value={settings.facing_pages} onChange={(v) => set("facing_pages", v)} />
                {format === "pdf" && (
                    <>
                        {settings.facing_pages && settings.page_break_before_chapters && (
                            <CompileCheck label={t("Chapters always on a right-hand page")} value={settings.chapters_on_right} onChange={(v) => set("chapters_on_right", v)} />
                        )}
                        <CompileCheck label={t("Include the fonts in the PDF")} value={settings.embed_fonts} onChange={(v) => set("embed_fonts", v)} />
                    </>
                )}
            </div>
            {format === "pdf" && (
                <p className="compile-note">
                    {settings.embed_fonts
                        ? t("The PDF carries the chosen font, as printers ask for. Characters outside Western European languages appear as “?”.")
                        : t("PDF uses the built-in Courier, Times or Helvetica closest to the chosen font. Characters outside Western European languages appear as “?”.")}
                </p>
            )}
        </fieldset>
    );
}
