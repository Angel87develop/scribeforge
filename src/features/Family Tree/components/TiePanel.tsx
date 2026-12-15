/// The panel of a couple, and the one of a tie that does not say how it is.

import { useState } from "react";
import { t } from "../../../shared/i18n";
import type { CharacterDto } from "../../../shared/ipc";
import { IconPlus, IconTrash } from "../../../shared/ui/Icons";
import type { Wish } from "../lib/changes";
import { isStranger, type Kinfolk, type Loose, type Union } from "../lib/family";
import type { Kin } from "../lib/kin";
import { ancestorsOf, childrenOf, parentsOf } from "../lib/views";
import type { Bond, Tie } from "../lib/words";
import { AddRelative } from "./AddRelative";
import { BONDS } from "./names";
import { Face, Panel, Row } from "./Panel";
import { BondSign } from "./TreeLines";

interface Shared {
    people: ReadonlyMap<string, CharacterDto>;
    folk: Kinfolk;
    editable: boolean;
    onSelect: (id: string) => void;
    onUntie: (id: string) => void;
    onClose: () => void;
}

const nameOf = (people: ReadonlyMap<string, CharacterDto>, id: string) => people.get(id)?.name ?? t("Unknown");

function Two({ a, b, people, sign, onSelect }: { a: string; b: string; people: Shared["people"]; sign: React.ReactNode; onSelect: (id: string) => void }) {
    const one = (id: string) => (
        <button type="button" onClick={() => onSelect(id)}>
            <Face person={people.get(id)} size={48} />
            <span>{nameOf(people, id)}</span>
        </button>
    );
    return (
        <header className="rm-pair">
            {one(a)}
            <span className="rm-pair-line ft-sign">{sign}</span>
            {one(b)}
        </header>
    );
}

interface CoupleProps extends Shared {
    union: Union;
    kin: Kin;
    onBond: (bond: Bond) => void;
    /** Adds a child of both. */
    onChild: (who: string, wish: Wish) => void;
    onCreate: (name: string) => Promise<string | null>;
    onHover: (id: string | null) => void;
}

export function CouplePanel({ union: u, people, folk, kin, editable, onBond, onChild, onCreate, onUntie, onSelect, onHover, onClose }: CoupleProps) {
    const [adding, setAdding] = useState(false);
    const children = childrenOf(folk, u.a).filter((c) => parentsOf(folk, c).includes(u.b));
    const over = new Set([...ancestorsOf(folk, u.a), ...ancestorsOf(folk, u.b)]);
    const candidates = [...people.values()].filter((c) => !over.has(c.id) && !children.includes(c.id));
    const strangers = isStranger(u.a) || isStranger(u.b);
    return (
        <Panel title={t("Couple")} onClose={onClose}>
            <Two a={u.a} b={u.b} people={people} onSelect={onSelect} sign={<Sign bond={u.bond} />} />
            {editable && !strangers && (
                <section>
                    <h3>{t("What they are")}</h3>
                    <div className="ft-bonds" role="radiogroup" aria-label={t("What they are")}>
                        {BONDS.map(({ id, name }) => (
                            <button key={id} type="button" role="radio" aria-checked={u.bond === id} onClick={() => onBond(id)}>
                                <Sign bond={id} /> {t(name)}
                            </button>
                        ))}
                    </div>
                    {u.bond === null && <p className="ft-hint">{t("All that is known is that they have children together.")}</p>}
                </section>
            )}
            <section>
                <h3>
                    {t("Children of both")}
                    {editable && !strangers && !adding && (
                        <button type="button" className="rm-button" title={t("Add a child")} aria-label={t("Add a child")} onClick={() => setAdding(true)}>
                            <IconPlus size={13} />
                        </button>
                    )}
                </h3>
                {children.map((c) => (
                    <Row key={c} person={people.get(c)} word={kin.name(c, u.a)} onSelect={() => onSelect(c)} onHover={(on) => onHover(on ? c : null)} />
                ))}
                {!children.length && !adding && <p className="rm-none">{t("None yet.")}</p>}
                {adding && (
                    <AddRelative
                        is="child"
                        candidates={candidates}
                        genders={folk.genders}
                        others={[]}
                        onAdd={(who, wish) => {
                            setAdding(false);
                            onChild(who, { ...wish, also: u.b });
                        }}
                        onCreate={onCreate}
                        onCancel={() => setAdding(false)}
                    />
                )}
            </section>
            {editable && u.tie && (
                <div className="rm-actions">
                    <button type="button" className="rm-delete" onClick={() => onUntie(u.tie!)}>
                        <IconTrash size={13} /> {t("Remove this tie")}
                    </button>
                </div>
            )}
        </Panel>
    );
}

export function Sign({ bond }: { bond: Bond | null }) {
    return (
        <svg className="ft-sign-icon" viewBox="-13 -13 26 26" width="24" height="24" aria-hidden="true">
            <BondSign bond={bond} />
        </svg>
    );
}

interface LooseProps extends Shared {
    loose: Loose;
    /** Says how it is: a new tie between two. */
    onSettle: (from: string, to: string, tie: Tie) => void;
}

/** "An uncle" is the brother of one of the parents: it asks of which. */
function waysOf(loose: Loose, folk: Kinfolk): { of: string; tie: Tie; from: string }[] {
    if (loose.up === null || Math.abs(loose.up) > 2 || !loose.up) return [];
    const [old, young] = loose.up > 0 ? [loose.from, loose.to] : [loose.to, loose.from];
    const label = loose.label.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
    const beside = /\b(ti[oa]|uncle|aunt|sobrin[oa]|nephew|niece)\b/.test(label);
    const straight = /\b(abuel[oa]|niet[oa]|grand-?(mother|father|parent|son|daughter|child))\b/.test(label);
    if (!beside && !straight) return [];
    let line = [young];
    for (let i = 0; i < Math.abs(loose.up) - (beside ? 0 : 1); i++) line = line.flatMap((x) => parentsOf(folk, x));
    return line
        .filter((x) => !isStranger(x))
        .map((of) => ({ of, from: old, tie: beside ? { is: "sibling", nature: "full" } : { is: "line", up: 1, nature: "blood" } }));
}

export function LoosePanel({ loose: l, people, folk, editable, onSettle, onSelect, onUntie, onClose }: LooseProps) {
    const ways = waysOf(l, folk);
    return (
        <Panel title={t("Family tie")} onClose={onClose}>
            <Two a={l.from} b={l.to} people={people} onSelect={onSelect} sign={<span className="ft-dash" />} />
            <p className="ft-hint center">
                {l.label ? `“${l.label}”. ` : ""}
                {ways.length ? t("They are family, but the tree does not know on which side.") : t("They are family, but the tree does not know how.")}
            </p>
            {editable && ways.length > 0 && (
                <section>
                    <h3>{t("How is it?")}</h3>
                    <div className="ft-ways">
                        {ways.map((w) => (
                            <button key={w.of} type="button" onClick={() => onSettle(w.from, w.of, w.tie)}>
                                {w.tie.is === "sibling"
                                    ? t("{a} and {b} are siblings", { a: nameOf(people, w.from), b: nameOf(people, w.of) })
                                    : t("{a} is a parent of {b}", { a: nameOf(people, w.from), b: nameOf(people, w.of) })}
                            </button>
                        ))}
                    </div>
                </section>
            )}
            {editable && (
                <div className="rm-actions">
                    <button type="button" className="rm-delete" onClick={() => onUntie(l.id)}>
                        <IconTrash size={13} /> {t("Remove this tie")}
                    </button>
                </div>
            )}
        </Panel>
    );
}
