/// The panel of somebody of the tree: their family, near and far, and the
/// buttons to add to it.

import { useMemo, useState, type ReactNode } from "react";
import { t, tn } from "../../../shared/i18n";
import type { CharacterDto } from "../../../shared/ipc";
import { IconOpen, IconPen, IconPlus, IconRelations, IconTrash } from "../../../shared/ui/Icons";
import { isStranger, type Kinfolk } from "../lib/family";
import type { Relative, Wish } from "../lib/changes";
import type { Kin } from "../lib/kin";
import { ancestorsOf, childrenOf, parentsOf, partnersOf, siblingsOf } from "../lib/views";
import type { Bond, FamilyTie, Gender, Nature, Tie } from "../lib/words";
import { AddRelative, Choice } from "./AddRelative";
import { BONDS, NATURES } from "./names";
import { Face, Panel, Row } from "./Panel";

interface Props {
    id: string;
    people: ReadonlyMap<string, CharacterDto>;
    folk: Kinfolk;
    ties: readonly FamilyTie[];
    kin: Kin;
    editable: boolean;
    /** The section where somebody is being added. */
    adding: Relative | null;
    onAdding: (is: Relative | null) => void;
    onRelate: (other: string, wish: Wish) => void;
    onCreate: (name: string) => Promise<string | null>;
    /** Says who a stranger is. */
    onName: (character: string, gender: Gender | null) => void;
    onTie: (id: string, tie: Tie) => void;
    onUntie: (id: string) => void;
    onGender: (gender: Gender | null) => void;
    onEdit: () => void;
    onOpenSheet: () => void;
    onMap: () => void;
    onSelect: (id: string) => void;
    onHover: (id: string | null) => void;
    onClose: () => void;
}

const SECTIONS: { is: Relative; name: string; add: string }[] = [
    { is: "parent", name: "Parents", add: "Add a parent" },
    { is: "sibling", name: "Siblings", add: "Add a sibling" },
    { is: "partner", name: "Partners", add: "Add a partner" },
    { is: "child", name: "Children", add: "Add a child" },
];
const GENDERS: { id: Gender | null; name: string }[] = [
    { id: "f", name: "Feminine" },
    { id: "m", name: "Masculine" },
    { id: null, name: "Neutral" },
];
const SOME = 6;

/** The relationship that says a tie between two, if one does. */
const tieOf = (ties: readonly FamilyTie[], a: string, b: string, is: Tie["is"]) => ties.find((x) => x.tie.is === is && ((x.from === a && x.to === b) || (x.from === b && x.to === a)));

export function PersonPanel(p: Props) {
    const { id, people, folk, ties, kin, editable, adding, onAdding } = p;
    const [all, setAll] = useState(false);
    const person = people.get(id);
    const inTree = folk.people.includes(id);

    const near: Record<Relative, string[]> = useMemo(
        () => ({ parent: parentsOf(folk, id), sibling: siblingsOf(folk, id), partner: partnersOf(folk, id), child: childrenOf(folk, id) }),
        [folk, id],
    );
    const further = useMemo(() => {
        const close = new Set([id, ...Object.values(near).flat()]);
        return folk.people
            .filter((x) => !close.has(x) && !isStranger(x))
            .flatMap((x) => {
                const word = kin.name(x, id);
                return word ? [{ id: x, word, far: kin.far(x, id) }] : [];
            })
            .sort((a, b) => a.far - b.far);
    }, [folk, kin, id, near]);

    const candidates = useMemo(() => {
        const taken = new Set([id, ...near.parent, ...near.child, ...(adding === "partner" || adding === "sibling" ? near[adding] : [])]);
        // Nobody is over themselves.
        const barred = new Set<string>(adding === "child" ? ancestorsOf(folk, id) : []);
        for (const x of people.keys()) if ((adding === "parent" || isStranger(id)) && ancestorsOf(folk, x).has(id)) barred.add(x);
        const family = new Set(folk.people);
        return [...people.values()].filter((c) => !taken.has(c.id) && !barred.has(c.id)).sort((a, b) => +family.has(a.id) - +family.has(b.id));
    }, [people, folk, id, near, adding]);

    const row = (other: string, is: Relative): ReactNode => {
        const link = is === "parent" ? folk.parents.get(id)?.find((x) => x.parent === other) : is === "child" ? folk.parents.get(other)?.find((x) => x.parent === id) : undefined;
        const union = is === "partner" ? folk.unions.find((u) => (u.a === id && u.b === other) || (u.b === id && u.a === other)) : undefined;
        const tie = link?.tie ?? union?.tie ?? (is === "sibling" ? tieOf(ties, id, other, "sibling")?.id : undefined) ?? null;
        return (
            <Row key={other} person={people.get(other)} word={kin.name(other, id)} onSelect={() => p.onSelect(other)} onHover={(on) => p.onHover(on ? other : null)}>
                {editable && tie && (
                    <span className="ft-tie">
                        {link && <Choice label={t("Kind of child")} value={link.nature} options={NATURES} onChange={(nature: Nature) => p.onTie(tie, { is: "line", up: 1, nature })} />}
                        {union?.bond && <Choice label={t("What they are")} value={union.bond} options={BONDS} onChange={(bond: Bond) => p.onTie(tie, { is: "union", bond })} />}
                        <button type="button" title={t("Remove this tie")} aria-label={t("Remove this tie")} onClick={() => p.onUntie(tie)}>
                            <IconTrash size={13} />
                        </button>
                    </span>
                )}
            </Row>
        );
    };

    if (!person)
        return (
            <Panel title={t("Unknown")} onClose={p.onClose}>
                <header className="rm-who">
                    <Face person={undefined} size={76} />
                    <h2>{t("Somebody unknown")}</h2>
                    <p className="ft-hint">{t("The family needs somebody here to make sense. Say who it is, or leave it as a mystery.")}</p>
                </header>
                {editable && (
                    <section>
                        <h3>{t("Who is it?")}</h3>
                        <AddRelative
                            is="parent"
                            stranger
                            candidates={candidates.filter((c) => !near.sibling.includes(c.id))}
                            genders={folk.genders}
                            others={[]}
                            onAdd={(who, wish) => p.onName(who, wish.gender)}
                            onCreate={p.onCreate}
                            onCancel={p.onClose}
                        />
                    </section>
                )}
                <section>
                    <h3>{t("Children")}</h3>
                    {near.child.map((c) => row(c, "child"))}
                </section>
            </Panel>
        );

    const others = adding === "child" ? near.partner : near.parent;
    const gender = folk.genders.get(id) ?? null;
    return (
        <Panel title={person.name} onClose={p.onClose}>
            <header className="rm-who">
                <Face person={person} size={76} />
                <h2>{person.name}</h2>
                {person.aliases.length > 0 && <p>{person.aliases.join(", ")}</p>}
                {person.age !== null && <small>{tn(person.age, "{n} year old", "{n} years old")}</small>}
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
                <button type="button" title={t("See on the relationship map")} aria-label={t("See on the relationship map")} onClick={p.onMap}>
                    <IconRelations size={13} />
                </button>
            </div>
            {editable && inTree && (
                <div className="ft-gender">
                    <span>{t("Words for them")}</span>
                    <div className="rm-segment" role="radiogroup" aria-label={t("Words for them")}>
                        {GENDERS.map((g) => (
                            <button key={g.name} type="button" role="radio" aria-checked={gender === g.id} onClick={() => p.onGender(g.id)}>
                                {t(g.name)}
                            </button>
                        ))}
                    </div>
                </div>
            )}
            {SECTIONS.map(({ is, name, add }) => (
                <section key={is}>
                    <h3>
                        {t(name)}
                        {editable && adding !== is && (
                            <button type="button" className="rm-button" title={t(add)} aria-label={t(add)} onClick={() => onAdding(is)}>
                                <IconPlus size={13} />
                            </button>
                        )}
                    </h3>
                    {near[is].map((other) => row(other, is))}
                    {adding === is && editable && (
                        <AddRelative
                            key={id}
                            is={is}
                            candidates={candidates}
                            genders={folk.genders}
                            others={others.flatMap((x) => people.get(x) ?? [])}
                            onAdd={p.onRelate}
                            onCreate={p.onCreate}
                            onCancel={() => onAdding(null)}
                        />
                    )}
                </section>
            ))}
            {further.length > 0 && (
                <section>
                    <h3>{t("Other relatives")}</h3>
                    {(all ? further : further.slice(0, SOME)).map((x) => (
                        <Row key={x.id} person={people.get(x.id)} word={x.word} onSelect={() => p.onSelect(x.id)} onHover={(on) => p.onHover(on ? x.id : null)} />
                    ))}
                    {further.length > SOME && (
                        <button type="button" className="ft-cancel" onClick={() => setAll(!all)}>
                            {all ? t("Show fewer") : t("Show all {n}", { n: further.length })}
                        </button>
                    )}
                </section>
            )}
        </Panel>
    );
}
