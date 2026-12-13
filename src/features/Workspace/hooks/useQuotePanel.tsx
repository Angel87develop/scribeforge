/// What the Insert menu shows for quotes. Choosing a style sets the paragraph
/// at the caret as a quote, or changes the style of the quote it is in.

import { useCallback, type MutableRefObject } from "react";
import { t } from "../../../shared/i18n";
import type { EditorApi } from "../../Editor/editorApi";
import { QuotePanel } from "../../Quotes/QuotePanel";
import type { MenuState } from "../menus";

interface Deps {
    editorApisRef: MutableRefObject<Map<string, EditorApi>>;
    focusedPaneRef: MutableRefObject<string>;
    setStatus: (message: string) => void;
}

export function useQuotePanel({ editorApisRef, focusedPaneRef, setStatus }: Deps): MenuState["quotePanel"] {
    return useCallback(
        (close) => {
            const editor = editorApisRef.current.get(focusedPaneRef.current);
            return (
                <QuotePanel
                    value={editor?.getQuoteStyle() ?? null}
                    onChoose={(style) => {
                        close();
                        if (!editor?.applyQuote(style)) setStatus(t("Open a document in the Text view first."));
                    }}
                    onRemove={() => {
                        close();
                        editor?.removeQuote();
                    }}
                />
            );
        },
        [editorApisRef, focusedPaneRef, setStatus],
    );
}
