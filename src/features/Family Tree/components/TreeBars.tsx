/// The bars over the tree: the way out and what is done with all of it, what
/// is shown, and what does not add up.

import type { ReactNode } from "react";
import { t, tn } from "../../../shared/i18n";
import { IconClose, IconExport, IconRedo, IconSearch, IconSliders, IconUndo } from "../../../shared/ui/Icons";
import { Popover } from "../../Relationship Map/components/Popover";
import { BACKGROUNDS } from "../../Relationship Map/lib/backgrounds";
import type { Trouble } from "../lib/family";
import type { View } from "../lib/views";
import { BONDS, SHOWS } from "./names";
import { Sign } from "./TiePanel";

/** How the tree looks on this computer. */
export interface Look {
    ground: string;
    /** What each one is to the person selected, on the cards. */
    kin: boolean;
    minimap: boolean;
    panel: boolean;
}

interface TopProps {
    /** Null until loaded. */
    count: { people: number; families: number } | null;
    editable: boolean;
    canUndo: boolean;
    canRedo: boolean;
    onUndo: () => void;
    onRedo: () => void;
    onClose: () => void;
    onFind: () => void;
    /** Undefined when there is nothing to draw. */
    onExport: (() => void) | undefined;
    look: Look;
    onLook: (look: Partial<Look>) => void;
    troubles: Trouble[];
    nameOf: (id: string) => string;
    onGo: (id: string) => void;
}

export function TreeTop(p: TopProps) {
    const button = (title: string, icon: ReactNode, onClick: (() => void) | undefined) => (
        <button type="button" className="rm-button" title={title} aria-label={title} disabled={!onClick} onClick={onClick}>
            {icon}
        </button>
    );
    return (
        <header className="rm-top">
            <button type="button" className="rm-float rm-back" title={t("Back to the text (Ctrl+Shift+Y)")} onClick={p.onClose}>
                <IconClose size={13} /> {t("Close tree")}
            </button>
            <div className="rm-float rm-title">
                <h1>{t("Family tree")}</h1>
                {p.count && p.count.people > 0 && (
                    <p>
                        {tn(p.count.people, "{n} person", "{n} people")}
                        <span>·</span>
                        {tn(p.count.families, "{n} family", "{n} families")}
                    </p>
                )}
            </div>
            <div className="rm-float rm-buttons">
                {p.troubles.length > 0 && (
                    <Popover title={t("What does not add up")} icon={<b className="ft-warning">{p.troubles.length}</b>} side="down">
                        {(close) => (
                            <div className="ft-troubles">
                                <h3>{t("What does not add up")}</h3>
                                {p.troubles.map((x, i) => (
                                    <button key={i} type="button" onClick={() => (close(), p.onGo(x.who[0]))}>
                                        {textOf(x, p.nameOf)}
                                    </button>
                                ))}
                            </div>
                        )}
                    </Popover>
                )}
                {p.editable && (
                    <>
                        {button(t("Undo (Ctrl+Z)"), <IconUndo size={16} />, p.canUndo ? p.onUndo : undefined)}
                        {button(t("Redo (Ctrl+Y)"), <IconRedo size={16} />, p.canRedo ? p.onRedo : undefined)}
                        <span className="rm-sep" />
                    </>
                )}
                {button(t("Find (Ctrl+F)"), <IconSearch size={16} />, p.onFind)}
                {button(t("Save as a picture…"), <IconExport size={16} />, p.onExport)}
                <Popover title={t("What is shown")} icon={<IconSliders size={16} />} side="down">
                    {() => <LookMenu look={p.look} onLook={p.onLook} />}
                </Popover>
            </div>
        </header>
    );
}

function textOf(x: Trouble, nameOf: (id: string) => string): string {
    const [a, b] = x.who.map(nameOf);
    if (x.kind === "circle") return t("{a} would be an ancestor and a descendant of {b} at once.", { a, b });
    if (x.kind === "parents") return t("{a} has more than two parents by blood.", { a });
    return t("{a} is not older than {b}, who is their child.", { a, b });
}

const LINES: { dash: string; name: string }[] = [
    { dash: "", name: "By blood" },
    { dash: "7 5", name: "Adopted" },
    { dash: "1 5", name: "Of a partner, or in their care" },
];

function LookMenu({ look, onLook }: { look: Look; onLook: (look: Partial<Look>) => void }) {
    return (
        <div className="rm-view">
            <h3>{t("Show")}</h3>
            <label>
                <input type="checkbox" checked={look.kin} onChange={(e) => onLook({ kin: e.target.checked })} />
                {t("What each one is to the person selected")}
            </label>
            <h3>{t("What each line means")}</h3>
            <div className="ft-legend">
                {LINES.map((l) => (
                    <span key={l.name}>
                        <svg width="26" height="8" aria-hidden="true">
                            <path d="M2 4H24" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeDasharray={l.dash || undefined} />
                        </svg>
                        {t(l.name)}
                    </span>
                ))}
                {BONDS.map((b) => (
                    <span key={b.id}>
                        <Sign bond={b.id} /> {t(b.name)}
                    </span>
                ))}
            </div>
            <h3>{t("Background")}</h3>
            <div className="rm-backgrounds" role="radiogroup" aria-label={t("Background")}>
                {BACKGROUNDS.map((b) => (
                    <button key={b.id} type="button" role="radio" aria-checked={look.ground === b.id} title={t(b.name)} aria-label={t(b.name)} onClick={() => onLook({ ground: b.id })}>
                        <i className="rm-ground" data-ground={b.id} />
                    </button>
                ))}
            </div>
        </div>
    );
}

interface ViewProps {
    view: View;
    /** Whom the views of one person would be about now. */
    who: string | null;
    nameOf: (id: string) => string;
    onView: (view: View) => void;
    /** What the panels leave free. */
    left: number;
    right: number;
}

export function ViewBar({ view, who, nameOf, onView, left, right }: ViewProps) {
    const about = view.who ?? who;
    return (
        <div className="ft-views" style={{ left, right }}>
            <div className="rm-float">
                <div className="rm-segment" role="radiogroup" aria-label={t("Who is shown")}>
                    {SHOWS.map(({ id, name, title }) => (
                        <button
                            key={id}
                            type="button"
                            role="radio"
                            aria-checked={view.show === id}
                            disabled={id !== "everyone" && !about}
                            title={id === "everyone" || about ? t(title) : t("Select somebody first")}
                            onClick={() => onView({ show: id, who: id === "everyone" ? null : (who ?? view.who) })}
                        >
                            {t(name)}
                        </button>
                    ))}
                </div>
                {view.who && <span className="ft-about">{t("of {name}", { name: nameOf(view.who) })}</span>}
            </div>
        </div>
    );
}
