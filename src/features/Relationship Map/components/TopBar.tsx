/// Over the map: the way out, what it holds, and what is done with all of it.

import type { ReactNode } from "react";
import { t, tn } from "../../../shared/i18n";
import { IconArrange, IconClose, IconExport, IconSearch } from "../../../shared/ui/Icons";
import { useSubject } from "../lib/subjects";

interface Props {
    /** Null until loaded. */
    count: { cards: number; lines: number } | null;
    onClose: () => void;
    onFind: () => void;
    /** Undefined when they cannot be arranged now. */
    onArrange: (() => void) | undefined;
    /** Undefined when there is nothing to draw. */
    onExport: (() => void) | undefined;
    /** More buttons, at the end. */
    children: ReactNode;
}

export function TopBar({ count, onClose, onFind, onArrange, onExport, children }: Props) {
    const { words } = useSubject();
    const button = (title: string, icon: ReactNode, onClick: (() => void) | undefined) => (
        <button type="button" className="rm-button" title={title} aria-label={title} disabled={!onClick} onClick={onClick}>
            {icon}
        </button>
    );
    return (
        <header className="rm-top">
            <button type="button" className="rm-float rm-back" title={t(words.back)} onClick={onClose}>
                <IconClose size={13} /> {t("Close map")}
            </button>
            <div className="rm-float rm-title">
                <h1>{t(words.title)}</h1>
                {count && (
                    <p>
                        {tn(count.cards, ...words.cardCount)}
                        <span>·</span>
                        {tn(count.lines, ...words.lineCount)}
                    </p>
                )}
            </div>
            <div className="rm-float rm-buttons">
                {button(t("Find (Ctrl+F)"), <IconSearch size={16} />, onFind)}
                {button(t(words.arrange), <IconArrange size={16} />, onArrange)}
                {button(t("Save as a picture…"), <IconExport size={16} />, onExport)}
                {children}
            </div>
        </header>
    );
}
