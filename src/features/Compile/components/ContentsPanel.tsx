/// The left column: the Manuscript and Research trees with checkboxes, and
/// how many documents and words are selected.

import type { DocumentMetaDto } from "../../../shared/ipc";
import { t, tn } from "../../../shared/i18n";
import { IconDocument, IconFolder } from "../../../shared/ui/Icons";
import { displayTitle, isFolderKind } from "../../binder/binderTree";
import type { CompileForm } from "../hooks/useCompileForm";

interface Props {
    form: CompileForm;
}

export function ContentsPanel({ form }: Props) {
    const { draft, research, draftRows, researchRows, included, toggle, selectRows, selectedDocs, selectedWords } = form;

    function tree(rows: { meta: DocumentMetaDto; depth: number }[]) {
        return rows
            .filter((r) => !r.meta.in_trash)
            .map((r) => (
                <label key={r.meta.id} className="compile-row" style={{ paddingLeft: 6 + r.depth * 16 }}>
                    <input type="checkbox" checked={included.has(r.meta.id)} onChange={(e) => toggle(r.meta, e.target.checked)} />
                    {isFolderKind(r.meta.kind) ? <IconFolder size={13} /> : <IconDocument size={13} />}
                    <span className="compile-row-title">{r.meta.title}</span>
                    {r.meta.word_count > 0 && <span className="compile-row-words">{r.meta.word_count}</span>}
                </label>
            ));
    }

    return (
        <section className="compile-contents">
            <div className="compile-section-head">
                <span>{t("Contents")}</span>
                <span className="spacer" />
                <button type="button" className="split-tb-btn" onClick={() => selectRows(draftRows, true)}>
                    {t("All")}
                </button>
                <button type="button" className="split-tb-btn" onClick={() => selectRows([...draftRows, ...researchRows], false)}>
                    {t("None")}
                </button>
            </div>
            <div className="compile-tree">
                <div className="compile-root">{draft ? displayTitle(draft) : t("Manuscript")}</div>
                {draftRows.length === 0 && <div className="compile-empty">{t("The manuscript is empty.")}</div>}
                {tree(draftRows)}
                {researchRows.length > 0 && (
                    <>
                        <div className="compile-root">{research ? displayTitle(research) : t("Research")}</div>
                        {tree(researchRows)}
                    </>
                )}
            </div>
            <div className="compile-summary">
                {tn(selectedDocs.length, "{n} document", "{n} documents")} · {tn(selectedWords, "{n} word", "{n} words")}
            </div>
        </section>
    );
}
