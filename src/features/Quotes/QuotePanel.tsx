/// The styles of quote, each one drawn with a sample. Fills the box it is
/// placed in.

import { useLayoutEffect, useRef } from "react";
import { t } from "../../shared/i18n";
import { artwork } from "../../shared/ui/artwork";
import { QUOTE_STYLES, type QuoteStyle } from "./styles";
import "./quotes.css";
import "./quote-panel.css";

interface Props {
    /** Id of the style of the quote at the caret, null outside quotes. */
    value: string | null;
    onChoose: (style: string) => void;
    /** Turn the quote back into plain text. */
    onRemove: () => void;
}

export function QuotePanel({ value, onChoose, onRemove }: Props) {
    const listRef = useRef<HTMLDivElement>(null);

    // Open where the style in use is.
    useLayoutEffect(() => {
        const list = listRef.current;
        const chosen = list?.querySelector<HTMLElement>("[aria-pressed=true]");
        if (list && chosen) list.scrollTop = chosen.offsetTop - (list.clientHeight - chosen.offsetHeight) / 2;
    }, []);

    return (
        // The editor keeps its selection while a style is chosen.
        <div className="quote-panel" onMouseDown={(e) => e.preventDefault()}>
            <h3>{t("Quote styles")}</h3>
            <div className="quote-panel-list" ref={listRef}>
                {QUOTE_STYLES.map((style) => (
                    <button key={style.id} aria-pressed={style.id === value} onClick={() => onChoose(style.id)}>
                        <span className="quote-panel-name">{t(style.name)}</span>
                        <Sample style={style} />
                    </button>
                ))}
            </div>
            <div className="quote-panel-footer">
                <button disabled={value === null} onClick={onRemove}>
                    {t("Remove quote formatting")}
                </button>
            </div>
        </div>
    );
}

function Sample({ style }: { style: QuoteStyle }) {
    return (
        <blockquote className={`quote quote-${style.id}`}>
            <span className="quote-mark" dangerouslySetInnerHTML={{ __html: artwork(style.mark) }} />
            <p>{t("A defining line.")}</p>
        </blockquote>
    );
}
