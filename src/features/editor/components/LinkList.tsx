/// The list of document titles shown after typing "[[" in the editor.

import type { Editor } from "@tiptap/core";
import { t } from "../../../shared/i18n";
import { DocIcon } from "../../binder/DocIcons";
import { acceptLink, type LinkQuery } from "../WikiLinks";

interface Props {
    query: LinkQuery;
    editor: Editor;
}

export function LinkList({ query, editor }: Props) {
    let pos: { left: number; top: number };
    try {
        const c = editor.view.coordsAtPos(query.from);
        pos = { left: c.left, top: c.bottom + 4 };
    } catch {
        return null;
    }
    return (
        <div className="link-list" style={{ left: pos.left, top: pos.top }} role="listbox" aria-label={t("Link to document")}>
            {query.items.length === 0 ? (
                <div className="link-list-empty">
                    {t("No document called “{title}”. Close with ]] to link it anyway.", { title: query.query })}
                </div>
            ) : (
                query.items.map((item, i) => (
                    <button
                        key={item.id}
                        type="button"
                        role="option"
                        aria-selected={i === query.index}
                        className={`link-list-item${i === query.index ? " active" : ""}`}
                        onMouseDown={(e) => {
                            e.preventDefault();
                            acceptLink(editor.view, item);
                        }}
                    >
                        <DocIcon
                            id={item.sheet === "character" ? "character:sheet" : item.sheet === "place" ? "location:sheet" : "notes:grey"}
                            size={14}
                        />
                        {item.title}
                    </button>
                ))
            )}
            <div className="link-list-hint">{t("↑↓ choose · Enter insert · Esc close")}</div>
        </div>
    );
}
