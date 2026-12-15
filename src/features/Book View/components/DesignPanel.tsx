/// How the pages of the book are: the paper, the letters, the chapters and
/// the title page. It is kept in the project, and compiling with "Your Book"
/// uses it.

import { useEffect, useState, type ReactNode } from "react";
import { api, type BookDto, type CompilePreset, type CompileSettings } from "../../../shared/ipc";
import { t } from "../../../shared/i18n";
import { useFonts } from "../../Compile/hooks/useFonts";
import { BOOK_PRESET, PAGE_SIZES, WRITING_FORMAT_PRESET } from "../../Compile/lib/compileOptions";
import { Measure } from "./Measure";

interface Props {
    book: BookDto;
    /** The name of the project and its author, for when the book has none. */
    project: { name: string; author: string | null };
    editable: boolean;
    onSettings: (patch: Partial<CompileSettings>) => void;
    onChange: (patch: Partial<BookDto>) => void;
    onError: (message: string) => void;
}

const CM = 2.54;
/** The ones that books are usually set in; only those installed are shown. */
const FOR_BOOKS = ["Garamond", "EB Garamond", "Palatino Linotype", "Book Antiqua", "Georgia", "Cambria", "Constantia", "Baskerville Old Face", "Times New Roman"];

export function DesignPanel({ book, project, editable, onSettings, onChange, onError }: Props) {
    const s = book.settings;
    const fonts = useFonts();
    const [presets, setPresets] = useState<CompilePreset[]>([]);
    useEffect(() => {
        api.listCompilePresets()
            .then(setPresets)
            .catch((e) => onError(String(e)));
    }, [onError]);

    const check = (key: keyof CompileSettings, label: string, disabled = false) => (
        <label className="bk-check">
            <input type="checkbox" checked={s[key] as boolean} disabled={disabled} onChange={(e) => onSettings({ [key]: e.target.checked })} />
            <span>{label}</span>
        </label>
    );
    const text = (label: string, value: string, placeholder: string, onText: (value: string) => void) => (
        <label className="bk-field">
            <span>{label}</span>
            <input type="text" value={value} placeholder={placeholder} maxLength={200} onChange={(e) => onText(e.target.value)} />
        </label>
    );
    const group = (names: string[], label: string) => (
        <optgroup label={label}>
            {names.map((f) => (
                <option key={f}>{f}</option>
            ))}
        </optgroup>
    );
    const usual = FOR_BOOKS.filter((f) => fonts.includes(f));

    return (
        <aside className="rm-float bk-side bk-design">
            <h2>{t("Design")}</h2>
            <fieldset className="bk-side-body" disabled={!editable}>
                <Section title={t("Start from")}>
                    <select
                        className="bk-select"
                        aria-label={t("Start from")}
                        value={book.own ? "" : WRITING_FORMAT_PRESET}
                        onChange={(e) => {
                            const preset = presets.find((p) => p.id === e.target.value);
                            if (e.target.value === WRITING_FORMAT_PRESET) onChange({ own: false });
                            else if (preset) onSettings({ ...preset.settings, facing_pages: s.facing_pages });
                        }}
                    >
                        {book.own && <option value="">{t("Its own design")}</option>}
                        <option value={WRITING_FORMAT_PRESET}>{t("The writing format of the editor")}</option>
                        {presets
                            .filter((p) => p.id !== BOOK_PRESET && p.id !== WRITING_FORMAT_PRESET)
                            .map((p) => (
                                <option key={p.id} value={p.id}>
                                    {t(p.label)}
                                </option>
                            ))}
                    </select>
                </Section>

                <Section title={t("Page")}>
                    <select className="bk-select" aria-label={t("Page size")} value={s.page_size} onChange={(e) => onSettings({ page_size: e.target.value as CompileSettings["page_size"] })}>
                        {PAGE_SIZES.map((size) => (
                            <option key={size.id} value={size.id}>
                                {t(size.label)}
                            </option>
                        ))}
                    </select>
                    <div className="bk-measures">
                        <Measure label={t("Outer margins")} unit="cm" value={s.margin * CM} min={0.7} max={7.5} step={0.1} onChange={(v) => onSettings({ margin: v / CM })} />
                        <Measure label={s.facing_pages ? t("Inner margin") : t("Left margin")} unit="cm" value={s.margin_left * CM} min={0.7} max={7.5} step={0.1} onChange={(v) => onSettings({ margin_left: v / CM })} />
                    </div>
                    {check("facing_pages", t("Printed on both sides"))}
                    {check("page_numbers", t("Page numbers"))}
                    {text(t("Header"), s.header_text, t("None"), (header_text) => onSettings({ header_text }))}
                </Section>

                <Section title={t("Text")}>
                    <select className="bk-select" aria-label={t("Font")} value={s.font_family} onChange={(e) => onSettings({ font_family: e.target.value })}>
                        {!fonts.includes(s.font_family) && <option>{s.font_family}</option>}
                        {usual.length > 0 && group(usual, t("For books"))}
                        {fonts.length > 0 && group(fonts.filter((f) => !usual.includes(f)), t("All the fonts"))}
                    </select>
                    <div className="bk-measures">
                        <Measure label={t("Size")} unit="pt" value={s.font_size} min={6} max={48} step={0.5} onChange={(font_size) => onSettings({ font_size })} />
                        <Measure label={t("Line spacing")} unit="×" value={s.line_spacing} min={0.8} max={4} step={0.05} decimals={2} onChange={(line_spacing) => onSettings({ line_spacing })} />
                        <Measure label={t("Indent")} unit="cm" value={s.first_line_indent * CM} min={0} max={5} step={0.1} onChange={(v) => onSettings({ first_line_indent: v / CM })} />
                        <Measure label={t("Between paragraphs")} unit="pt" value={s.paragraph_spacing} min={0} max={72} step={1} onChange={(paragraph_spacing) => onSettings({ paragraph_spacing })} />
                    </div>
                    <div className="rm-segment" role="radiogroup" aria-label={t("Alignment")}>
                        {(["justify", "left"] as const).map((a) => (
                            <button key={a} type="button" role="radio" aria-checked={s.alignment === a} onClick={() => onSettings({ alignment: a })}>
                                {a === "justify" ? t("Justified") : t("Left")}
                            </button>
                        ))}
                    </div>
                    {s.language.toLowerCase().startsWith("es") && check("hyphenate", t("Cut words at the end of the lines"), s.alignment !== "justify")}
                    {check("scene_break_designs", t("Scene breaks with their style"))}
                    {check("quote_designs", t("Quotes with their style"))}
                </Section>

                <Section title={t("Chapters")}>
                    {check("page_break_before_chapters", t("Each chapter on a new page"))}
                    {check("chapters_on_right", t("Always on a right-hand page"), !s.facing_pages || !s.page_break_before_chapters)}
                    {check("folder_titles", t("Folder titles as chapter headings"))}
                    {check("document_titles", t("Document titles as headings"))}
                    {check("uppercase_titles", t("Titles in capitals"))}
                    {text(t("Scene separator"), s.separator, t("Blank line"), (separator) => onSettings({ separator }))}
                </Section>

                <Section title={t("Title page")}>
                    {check("title_page", t("The book opens with its title"))}
                    {text(t("Title"), book.title, project.name, (title) => onChange({ title }))}
                    {text(t("Author"), book.author, project.author ?? t("Optional"), (author) => onChange({ author }))}
                </Section>
            </fieldset>
        </aside>
    );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
    return (
        <section>
            <h3>{title}</h3>
            {children}
        </section>
    );
}
