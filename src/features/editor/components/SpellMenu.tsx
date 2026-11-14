/// The menu that opens on right-click over a misspelled word: suggestions,
/// add to dictionary, ignore.

import { api } from "../../../shared/ipc";
import { t } from "../../../shared/i18n";
import { acceptWord } from "../Spellcheck";

export interface SpellMenuState {
    x: number;
    y: number;
    from: number;
    to: number;
    word: string;
    /** Null while loading. */
    suggestions: string[] | null;
}

interface Props {
    menu: SpellMenuState;
    editable: boolean;
    onReplace: (word: string) => void;
    onClose: () => void;
}

export function SpellMenu({ menu, editable, onReplace, onClose }: Props) {
    return (
        <>
            <div
                className="ctx-backdrop"
                onMouseDown={(e) => {
                    e.preventDefault();
                    onClose();
                }}
                onContextMenu={(e) => {
                    e.preventDefault();
                    onClose();
                }}
            />
            <div className="ctx-menu spell-menu" style={{ left: menu.x, top: menu.y }}>
                {menu.suggestions === null && <div className="ctx-item disabled">{t("Looking for suggestions…")}</div>}
                {menu.suggestions?.length === 0 && <div className="ctx-item disabled">{t("No suggestions")}</div>}
                {menu.suggestions?.map((s) => (
                    <button
                        key={s}
                        className="ctx-item spell-suggestion"
                        disabled={!editable}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => onReplace(s)}
                    >
                        {s}
                    </button>
                ))}
                <div className="ctx-sep" />
                <button
                    className="ctx-item"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                        const w = menu.word;
                        onClose();
                        api.addToDictionary(w)
                            .then(() => acceptWord(w, "dictionary"))
                            .catch(() => undefined);
                    }}
                >
                    {t("Add “{word}” to Dictionary", { word: menu.word })}
                </button>
                <button
                    className="ctx-item"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                        acceptWord(menu.word, "ignore");
                        onClose();
                    }}
                >
                    {t("Ignore")}
                </button>
            </div>
        </>
    );
}
