/// Adds somebody to the family of someone: what they are, and a character that
/// there is already or a new one.

import { useEffect, useMemo, useRef, useState } from "react";
import { getLanguage, t } from "../../../shared/i18n";
import type { CharacterDto } from "../../../shared/ipc";
import { IconPlus } from "../../../shared/ui/Icons";
import { CharacterAvatar } from "../../Characters/components/CharacterAvatar";
import type { Relative, SiblingNature, Wish } from "../lib/changes";
import { wordFor } from "../lib/kin";
import type { Bond, Gender, Nature, Tie } from "../lib/words";
import { BONDS, NATURES, SIBLING_NATURES } from "./names";

interface Props {
    is: Relative;
    /** Those who can be it, the likely ones first. */
    candidates: CharacterDto[];
    genders: ReadonlyMap<string, Gender>;
    /** Who can be the other parent of a child, or the one that half-siblings
     *  share. */
    others: CharacterDto[];
    /** It is to say who is somebody that the tree already needs. */
    stranger?: boolean;
    onAdd: (who: string, wish: Wish) => void;
    /** Adds a character. Null when it could not be. */
    onCreate: (name: string) => Promise<string | null>;
    onCancel: () => void;
}

const GENDERS: (Gender | null)[] = ["f", "m", null];
const MOST = 6;
const plain = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

export function AddRelative({ is, candidates, genders, others, stranger, onAdd, onCreate, onCancel }: Props) {
    const [gender, setGender] = useState<Gender | null>(null);
    const [nature, setNature] = useState<Nature>("blood");
    const [bond, setBond] = useState<Bond>("married");
    const [sibling, setSibling] = useState<SiblingNature>("full");
    const [also, setAlso] = useState<string>(others[0]?.id ?? "");
    const [name, setName] = useState("");
    const [busy, setBusy] = useState(false);
    const root = useRef<HTMLDivElement>(null);
    const input = useRef<HTMLInputElement>(null);

    useEffect(() => {
        root.current?.scrollIntoView({ block: "nearest" });
        input.current?.focus({ preventScroll: true });
    }, []);

    const tie: Tie = is === "partner" ? { is: "union", bond } : is === "sibling" ? { is: "sibling", nature: sibling } : { is: "line", up: is === "parent" ? 1 : -1, nature };
    // "Partner" and others are the same for everybody: nothing to choose.
    const plainTie: Tie = tie.is === "line" && tie.nature === "adopted" ? { ...tie, nature: "blood" } : tie;
    const words = GENDERS.map((g) => ({ gender: g, word: wordFor(plainTie, g, getLanguage()) ?? "" }));
    const choice = words[0].word !== words[1].word;

    const clean = name.trim().replace(/\s+/g, " ");
    const wanted = plain(clean);
    const found = useMemo(() => candidates.filter((c) => plain([c.name, ...c.aliases].join(" ")).includes(wanted)), [candidates, wanted]);
    const exact = candidates.find((c) => plain(c.name) === wanted);

    const wish = (who: string | null): Wish => ({ is, nature, bond, sibling, gender: gender ?? (who ? (genders.get(who) ?? null) : null), also: is === "child" || (is === "sibling" && sibling === "half") ? also || null : null });
    const create = async () => {
        if (!clean || busy) return;
        setBusy(true);
        const id = await onCreate(clean);
        if (id) onAdd(id, wish(null));
        else setBusy(false);
    };

    return (
        <div
            ref={root}
            className="ft-add"
            onKeyDown={(e) => {
                if (e.key !== "Escape") return;
                e.stopPropagation();
                onCancel();
            }}
        >
            {choice && (
                <div className="rm-segment" role="radiogroup" aria-label={t("What they are")}>
                    {words.map(({ gender: g, word }) => (
                        <button key={g ?? "any"} type="button" role="radio" aria-checked={gender === g} title={word} onClick={() => setGender(g)}>
                            <span>{g ? word : t("Either")}</span>
                        </button>
                    ))}
                </div>
            )}
            {is === "partner" && <Choice label={t("What they are")} value={bond} options={BONDS} onChange={setBond} />}
            {is === "sibling" && <Choice label={t("Kind of siblings")} value={sibling} options={SIBLING_NATURES} onChange={setSibling} />}
            {(is === "parent" || is === "child") && !stranger && <Choice label={t("Kind of child")} value={nature} options={NATURES} onChange={setNature} />}
            {(is === "child" || (is === "sibling" && sibling === "half")) && others.length > 0 && (
                <label className="ft-also">
                    <span>{is === "child" ? t("With") : t("Both children of")}</span>
                    <select value={also} onChange={(e) => setAlso(e.target.value)}>
                        {others.map((o) => (
                            <option key={o.id} value={o.id}>
                                {o.name}
                            </option>
                        ))}
                        {is === "child" && <option value="">{t("Not known")}</option>}
                    </select>
                </label>
            )}
            <input
                ref={input}
                type="text"
                value={name}
                placeholder={t("Name…")}
                aria-label={t("Name…")}
                disabled={busy}
                onChange={(e) => setName(e.target.value)}
                onKeyDown={(e) => {
                    if (e.key !== "Enter") return;
                    e.preventDefault();
                    if (exact) onAdd(exact.id, wish(exact.id));
                    else void create();
                }}
            />
            <div className="ft-found">
                {clean && !exact && (
                    <button type="button" disabled={busy} onClick={() => void create()}>
                        <span className="ft-new">
                            <IconPlus size={13} />
                        </span>
                        <span className="rm-relation-name">{t("New character “{name}”", { name: clean })}</span>
                    </button>
                )}
                {found.slice(0, MOST).map((c) => (
                    <button key={c.id} type="button" disabled={busy} onClick={() => onAdd(c.id, wish(c.id))}>
                        <CharacterAvatar character={c} size={22} />
                        <span className="rm-relation-name">{c.name}</span>
                    </button>
                ))}
                {found.length > MOST && <small>{t("Write to find the rest.")}</small>}
            </div>
            <button type="button" className="ft-cancel" onClick={onCancel}>
                {t("Cancel")}
            </button>
        </div>
    );
}

interface ChoiceProps<T extends string> {
    label: string;
    value: T;
    options: { id: T; name: string }[];
    onChange: (id: T) => void;
}

export function Choice<T extends string>({ label, value, options, onChange }: ChoiceProps<T>) {
    return (
        <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value as T)}>
            {options.map((o) => (
                <option key={o.id} value={o.id}>
                    {t(o.name)}
                </option>
            ))}
        </select>
    );
}
