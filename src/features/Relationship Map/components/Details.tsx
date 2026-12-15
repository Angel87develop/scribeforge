/// The panel on the right, for what is selected: a card with what joins it to
/// others, one relationship, or an arrow.

import { useState, type ReactNode } from "react";
import type { LineStyle, MapArrow, Relationship } from "../../../shared/ipc";
import { getLanguage, t, tn } from "../../../shared/i18n";
import {
    IconArrowBoth,
    IconArrowRight,
    IconClose,
    IconEyeOff,
    IconOpen,
    IconPen,
    IconPlus,
    IconSwap,
    IconTrash,
} from "../../../shared/ui/Icons";
import { INK_COLORS } from "../lib/items";
import type { Suggestion } from "../lib/kind";
import { colorOf, findKind, suggestionText, withUsed, wordOf } from "../lib/kinds";
import { useSubject, type Card } from "../lib/subjects";
import { CardAvatar } from "./CardAvatar";
import { Swatches } from "./Swatches";

function Panel({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
    return (
        <aside className="rm-float rm-details" aria-label={title}>
            <button type="button" className="rm-button rm-details-close" title={t("Close")} aria-label={t("Close")} onClick={onClose}>
                <IconClose size={13} />
            </button>
            {children}
        </aside>
    );
}

// ---- A card ----------------------------------------------------------------

interface CardProps {
    card: Card;
    cards: Card[];
    /** The ones it is part of. */
    relationships: Relationship[];
    editable: boolean;
    onTag: (tag: string) => void;
    onEdit: () => void;
    onOpenSheet: () => void;
    onHide: () => void;
    onRelate: (other: string) => void;
    onSelect: (id: string) => void;
    onHover: (id: string | null) => void;
    onClose: () => void;
}

export function CardDetails(p: CardProps) {
    const { card: c, cards, relationships, editable } = p;
    const { tags, fixedTags, words } = useSubject();
    const tag = tags.find((x) => x.id === c.tag);
    const others = cards
        .filter((o) => o.id !== c.id)
        .sort((a, b) => a.name.localeCompare(b.name, getLanguage()));
    return (
        <Panel title={c.name} onClose={p.onClose}>
            <header className="rm-who">
                <CardAvatar card={c} size={76} />
                <h2>{c.name}</h2>
                {c.aliases.length > 0 && <p>{c.aliases.join(", ")}</p>}
                {fixedTags ? (
                    <small>{tag && t(tag.name)}</small>
                ) : (
                    tags.length > 0 && (
                        <select aria-label={t(words.tag)} value={tag ? c.tag : ""} disabled={!editable} onChange={(e) => p.onTag(e.target.value)}>
                            <option value="">{t(words.noTag)}</option>
                            {tags.map((x) => (
                                <option key={x.id} value={x.id}>
                                    {t(x.name)}
                                </option>
                            ))}
                        </select>
                    )
                )}
                {c.total !== undefined && (
                    <small>{tn(c.total, "Named {n} time in the story", "Named {n} times in the story")}</small>
                )}
            </header>
            <div className="rm-actions">
                {editable && (
                    <button type="button" onClick={p.onEdit}>
                        <IconPen size={13} /> {t("Edit…")}
                    </button>
                )}
                <button type="button" onClick={p.onOpenSheet}>
                    <IconOpen size={13} /> {t("Open sheet")}
                </button>
                {editable && (
                    <button type="button" onClick={p.onHide} title={t("Hide from the map")} aria-label={t("Hide from the map")}>
                        <IconEyeOff size={13} />
                    </button>
                )}
            </div>
            <section>
                <h3>{t(words.lines)}</h3>
                {relationships.length === 0 && <p className="rm-none">{t(words.noLines)}</p>}
                <div className="rm-relations" onPointerLeave={() => p.onHover(null)}>
                    {relationships.map((r) => {
                        const mine = r.from === c.id;
                        const other = cards.find((o) => o.id === (mine ? r.to : r.from));
                        if (!other) return null;
                        return (
                            <button key={r.id} type="button" onPointerEnter={() => p.onHover(r.id)} onClick={() => p.onSelect(r.id)}>
                                <span className="rm-chip" style={{ color: colorOf(r) }}>
                                    {wordOf(r, c.id) || t("No name")}
                                </span>
                                <span className="rm-way">{r.mutual ? "⇄" : mine ? "→" : "←"}</span>
                                <CardAvatar card={other} size={22} />
                                <span className="rm-relation-name">{other.name}</span>
                            </button>
                        );
                    })}
                </div>
                {editable && others.length > 0 && (
                    <label className="rm-relate">
                        <IconPlus size={13} />
                        <select value="" aria-label={t(words.addLine)} onChange={(e) => e.target.value && p.onRelate(e.target.value)}>
                            <option value="">{t(words.addLineWith)}</option>
                            {others.map((o) => (
                                <option key={o.id} value={o.id}>
                                    {o.name}
                                </option>
                            ))}
                        </select>
                    </label>
                )}
            </section>
        </Panel>
    );
}

// ---- A relationship --------------------------------------------------------

interface RelationshipProps {
    relationship: Relationship;
    from: Card;
    to: Card;
    editable: boolean;
    /** The user bent the line. */
    bent: boolean;
    /** `group` joins what is typed into one step of undo. */
    onPatch: (patch: Partial<Relationship>, group?: string) => void;
    onFlip: () => void;
    onStraighten: () => void;
    onDelete: () => void;
    onSelect: (id: string) => void;
    onClose: () => void;
}

export function RelationshipDetails(p: RelationshipProps) {
    const { relationship: r, from, to, editable, onPatch } = p;
    const { kinds: all, words } = useSubject();
    const kinds = withUsed(all, r.kind ? [r] : []);
    /** Looked at, not chosen: its suggestions are shown. */
    const [browsing, setBrowsing] = useState<string | null>(null);
    const kind = kinds.find((k) => k.id === (browsing ?? r.kind));

    const choose = (s: Suggestion) => {
        setBrowsing(null);
        onPatch({ kind: kind!.id, label: t(s.label), back: s.back ? t(s.back) : "", mutual: !s.oneWay });
    };
    return (
        <Panel title={t(words.line)} onClose={p.onClose}>
            <header className="rm-pair">
                <button type="button" title={from.name} onClick={() => p.onSelect(from.id)}>
                    <CardAvatar card={from} size={48} />
                    <span>{from.name}</span>
                </button>
                <span className="rm-pair-line" style={{ color: colorOf(r) }}>
                    {r.mutual ? <IconArrowBoth size={26} /> : <IconArrowRight size={26} />}
                </span>
                <button type="button" title={to.name} onClick={() => p.onSelect(to.id)}>
                    <CardAvatar card={to} size={48} />
                    <span>{to.name}</span>
                </button>
            </header>
            <fieldset disabled={!editable}>
                <Direction mutual={r.mutual} onMutual={(mutual) => onPatch({ mutual })} onFlip={p.onFlip} />

                <section>
                    <h3>{t(words.between)}</h3>
                    <div className="rm-kinds" role="radiogroup" aria-label={t(words.lineKind)}>
                        {kinds.map((k) => (
                            <button
                                key={k.id}
                                type="button"
                                role="radio"
                                aria-checked={r.kind === k.id}
                                className={kind?.id === k.id ? "open" : undefined}
                                style={{ color: k.color }}
                                onClick={() => {
                                    // With words already chosen, only look.
                                    if ((r.label || r.back) && k.suggestions.length) setBrowsing(k.id);
                                    else {
                                        setBrowsing(null);
                                        onPatch({ kind: k.id });
                                    }
                                }}
                            >
                                <i />
                                <span>{t(k.name)}</span>
                            </button>
                        ))}
                    </div>
                    {kind && kind.suggestions.length > 0 && (
                        <div className="rm-suggestions" style={{ color: kind.color }}>
                            {kind.suggestions.map((s) => (
                                <button
                                    key={s.label}
                                    type="button"
                                    aria-pressed={r.kind === kind.id && r.label === t(s.label)}
                                    onClick={() => choose(s)}
                                >
                                    {suggestionText(s)}
                                </button>
                            ))}
                            {browsing && browsing !== r.kind && (
                                <button
                                    type="button"
                                    className="keep"
                                    onClick={() => {
                                        setBrowsing(null);
                                        onPatch({ kind: kind.id });
                                    }}
                                >
                                    {t("Keep my words")}
                                </button>
                            )}
                        </div>
                    )}
                </section>

                <section>
                    <label className="rm-field">
                        <span>{t(words.what, { a: from.name, b: to.name })}</span>
                        <input
                            type="text"
                            value={r.label}
                            placeholder={t("In your own words")}
                            onChange={(e) => onPatch({ label: e.target.value }, "label")}
                        />
                    </label>
                    {r.mutual && (
                        <label className="rm-field">
                            <span>{t(words.what, { a: to.name, b: from.name })}</span>
                            <input
                                type="text"
                                value={r.back}
                                placeholder={r.label ? t("The same") : t("In your own words")}
                                onChange={(e) => onPatch({ back: e.target.value }, "back")}
                            />
                        </label>
                    )}
                    <label className="rm-field">
                        <span>{t("Notes")}</span>
                        <textarea
                            rows={3}
                            value={r.note}
                            placeholder={t(words.notes)}
                            onChange={(e) => onPatch({ note: e.target.value }, "note")}
                        />
                    </label>
                </section>

                <section>
                    <h3>{t("Line")}</h3>
                    <LineStyles value={r.line || "dashed"} onChange={(line) => onPatch({ line: line === "dashed" ? "" : line })} />
                    <Swatches
                        colors={["", ...new Set(kinds.map((k) => k.color).filter((c) => c !== findKind(r.kind).color))]}
                        value={r.color}
                        fallback={findKind(r.kind).color}
                        onChange={(color) => onPatch({ color }, "color")}
                    />
                </section>
                <Ending bent={p.bent} onStraighten={p.onStraighten} onDelete={p.onDelete} />
            </fieldset>
        </Panel>
    );
}

// ---- An arrow --------------------------------------------------------------

interface ArrowProps {
    arrow: MapArrow;
    editable: boolean;
    bent: boolean;
    onPatch: (patch: Partial<MapArrow>, group?: string) => void;
    onStraighten: () => void;
    onDelete: () => void;
    onClose: () => void;
}

export function ArrowDetails({ arrow: a, editable, bent, onPatch, onStraighten, onDelete, onClose }: ArrowProps) {
    return (
        <Panel title={t("Arrow")} onClose={onClose}>
            <h2 className="rm-details-title">{t("Arrow")}</h2>
            <fieldset disabled={!editable}>
                <Direction
                    mutual={a.mutual}
                    onMutual={(mutual) => onPatch({ mutual })}
                    onFlip={() => onPatch({ from: a.to, to: a.from })}
                />
                <section>
                    <label className="rm-field">
                        <span>{t("Text")}</span>
                        <input type="text" autoFocus value={a.label} onChange={(e) => onPatch({ label: e.target.value }, "label")} />
                    </label>
                </section>
                <section>
                    <h3>{t("Line")}</h3>
                    <LineStyles value={a.line || "solid"} onChange={(line) => onPatch({ line: line === "solid" ? "" : line })} />
                    <Swatches colors={INK_COLORS} value={a.color} onChange={(color) => onPatch({ color }, "color")} />
                </section>
                <Ending bent={bent} onStraighten={onStraighten} onDelete={onDelete} />
            </fieldset>
        </Panel>
    );
}

// ---- Shared by the last two ------------------------------------------------

interface DirectionProps {
    mutual: boolean;
    onMutual: (mutual: boolean) => void;
    onFlip: () => void;
}

function Direction({ mutual, onMutual, onFlip }: DirectionProps) {
    return (
        <div className="rm-actions">
            <div className="rm-segment" role="radiogroup" aria-label={t("Direction")}>
                <button type="button" role="radio" aria-checked={!mutual} onClick={() => onMutual(false)}>
                    <IconArrowRight size={14} /> {t("One way")}
                </button>
                <button type="button" role="radio" aria-checked={mutual} onClick={() => onMutual(true)}>
                    <IconArrowBoth size={14} /> {t("Both ways")}
                </button>
            </div>
            <button type="button" title={t("Swap the two sides")} aria-label={t("Swap the two sides")} onClick={onFlip}>
                <IconSwap size={14} />
            </button>
        </div>
    );
}

const LINES: { id: LineStyle; name: string; dash?: string }[] = [
    { id: "dashed", name: "Dashes", dash: "6 4" },
    { id: "solid", name: "Solid" },
    { id: "dotted", name: "Dots", dash: "0.1 5" },
];

function LineStyles({ value, onChange }: { value: LineStyle; onChange: (line: LineStyle) => void }) {
    return (
        <div className="rm-segment lines" role="radiogroup" aria-label={t("Line")}>
            {LINES.map(({ id, name, dash }) => (
                <button
                    key={id}
                    type="button"
                    role="radio"
                    aria-checked={value === id}
                    title={t(name)}
                    aria-label={t(name)}
                    onClick={() => onChange(id)}
                >
                    <svg width="40" height="8" aria-hidden="true">
                        <path d="M3 4H37" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeDasharray={dash} />
                    </svg>
                </button>
            ))}
        </div>
    );
}

function Ending({ bent, onStraighten, onDelete }: { bent: boolean; onStraighten: () => void; onDelete: () => void }) {
    return (
        <div className="rm-actions">
            {bent && (
                <button type="button" onClick={onStraighten}>
                    {t("Undo the bend")}
                </button>
            )}
            <button type="button" className="rm-delete" onClick={onDelete}>
                <IconTrash size={13} /> {t("Delete")}
            </button>
        </div>
    );
}
