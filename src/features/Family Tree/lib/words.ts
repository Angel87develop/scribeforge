/// What a relationship says about the family. Relationships are written freely
/// and in any language ("Madre", "adoptive father", "Hermano/a"): this finds
/// the tie behind the words, in English and in Spanish.

import type { Relationship } from "../../../shared/ipc";

export type Gender = "f" | "m";
/** How someone is the child of someone. */
export type Nature = "blood" | "adopted" | "step" | "foster";
export type Bond = "married" | "partner" | "betrothed" | "lover" | "former";

export type Tie =
    /** Straight up or down: 1 is a parent, 2 a grandparent, -1 a child. */
    | { is: "line"; up: number; nature: Nature }
    | { is: "sibling"; nature: "full" | "half" | "step" }
    | { is: "union"; bond: Bond }
    /** Beside the line: 1 is an uncle, 0 a cousin, -1 a nephew. */
    | { is: "side"; up: number }
    /** Family without knowing exactly how; `up` if the words tell it. */
    | { is: "kin"; up: number | null };

const plain = (text: string) =>
    text
        .toLowerCase()
        .normalize("NFD")
        .replace(/\p{M}/gu, "")
        .replace(/\s+/g, " ")
        .trim();

/** The first one that is found wins, so "great-grandmother" goes before
 *  "grandmother", and this before "mother". */
const RULES: [RegExp, (text: string) => Tie][] = [
    [/\b(madrina|padrino|ahijad[oa]|god(mother|father|parent|son|daughter|child))\b/, (x) => ({ is: "kin", up: /ahijad|son|daughter|child/.test(x) ? -1 : 1 })],
    [/\b(madrastra|padrastro|step-? ?(mother|father|parent|mom|dad))\b/, () => ({ is: "line", up: 1, nature: "step" })],
    [/\b(hijastr[oa]|step-? ?(son|daughter|child))\b/, () => ({ is: "line", up: -1, nature: "step" })],
    [/\b(hermanastr[oa]|step-? ?(brother|sister|sibling))\b/, () => ({ is: "sibling", nature: "step" })],
    [/\b(suegr[oa]|(mother|father|parent)-? ?in-? ?law)\b/, () => ({ is: "kin", up: 1 })],
    [/\b(yerno|nuera|(son|daughter)-? ?in-? ?law)\b/, () => ({ is: "kin", up: -1 })],
    [/\b(cunad[oa]|concunad[oa]|consuegr[oa]|(brother|sister)-? ?in-? ?law|in-?laws?|familia politica)\b/, () => ({ is: "kin", up: 0 })],
    [/\b(tatarabuel[oa]|great-? ?great-? ?grand-?(mother|father|parent))\b/, () => line(4)],
    [/\b(bisabuel[oa]|great-? ?grand-?(mother|father|parent))\b/, () => line(3)],
    [/\b(tataraniet[oa]|great-? ?great-? ?grand-?(son|daughter|child))\b/, () => line(-4)],
    [/\b(bi[sz]niet[oa]|great-? ?grand-?(son|daughter|child))\b/, () => line(-3)],
    [/\b(ti[oa] abuel[oa]|(great|grand)-? ?(uncle|aunt))\b/, () => ({ is: "side", up: 2 })],
    [/\b(sobrin[oa] niet[oa]|(great|grand)-? ?(nephew|niece))\b/, () => ({ is: "side", up: -2 })],
    [/\b(abuel[oa]|yay[oa]|grand-?(mother|father|parent|ma|pa)|granny)\b/, () => line(2)],
    [/\b(niet[oa]|grand-?(son|daughter|child))\b/, () => line(-2)],
    [/\b(ti[oa]|uncle|aunt)\b/, () => ({ is: "side", up: 1 })],
    [/\b(sobrin[oa]|nephew|niece)\b/, () => ({ is: "side", up: -1 })],
    [/\b(prim[oa]|cousin)\b/, () => ({ is: "side", up: 0 })],
    [/\b(medi[oa] herman[oa]|half-? ?(brother|sister|sibling))\b/, () => ({ is: "sibling", nature: "half" })],
    [/\b(herman[oa]|gemel[oa]|melliz[oa]|twin|brother|sister|sibling)\b/, () => ({ is: "sibling", nature: "full" })],
    [/\b(madre|padre|mama|papa|progenitora?|mother|father|parent|mum|mom|dad)\b/, (x) => line(1, natureOf(x))],
    [/\b(hij[oa]|primogenit[oa]|son|daughter|child)\b/, (x) => line(-1, natureOf(x))],
    [/\b(tutora?|guardian)\b/, () => line(1, "foster")],
    [/\b(pupil[oa]|ward)\b/, () => line(-1, "foster")],
    [/\bex\b|\bex-?(marido|mujer|espos|novi|pareja|husband|wife|boyfriend|girlfriend|partner)|\b(former|divorciad[oa]|divorced|separad[oa]|estranged)\b/, () => ({ is: "union", bond: "former" })],
    [/\b(prometid[oa]|betrothed|fiancee?|engaged)\b/, () => ({ is: "union", bond: "betrothed" })],
    [/\b(amantes?|lovers?|concubina|mistress)\b/, () => ({ is: "union", bond: "lover" })],
    [/\b(espos[oa]|marido|mujer|conyuge|consorte|casad[oa]|viud[oa]|spouse|husband|wife|consort|married|widow(er)?)\b/, () => ({ is: "union", bond: "married" })],
    [/\b(pareja|novi[oa]|companer[oa]|partner|boyfriend|girlfriend)\b/, () => ({ is: "union", bond: "partner" })],
    [/\b(antepasad[oa]|ancestr[oa]|ancestor|forebear)\b/, () => ({ is: "kin", up: null })],
    [/\b(descendiente|descendant|linaje|bloodline|pariente|relative|familia|family|kin)\b/, () => ({ is: "kin", up: null })],
];

const line = (up: number, nature: Nature = "blood"): Tie => ({ is: "line", up, nature });

const natureOf = (text: string): Nature => (/adopt/.test(text) ? "adopted" : /acogid|foster/.test(text) ? "foster" : "blood");

const SHE = /mother|\bmom\b|\bmum\b|daughter|sister|\baunt|niece|wife|girlfriend|\bwidow\b|mistress|fiancee|grandma|granny|\b(madre|mama|madrina|mujer|nuera|concubina|progenitora|tutora|(ex)?(madrastra|hija|hijastra|hermana|hermanastra|gemela|melliza|abuela|yaya|bisabuela|tatarabuela|nieta|biznieta|bisnieta|tataranieta|tia|sobrina|prima|suegra|cunada|concunada|consuegra|esposa|novia|prometida|viuda|pupila|companera|primogenita|ahijada|casada|divorciada|antepasada))\b/;
const HE = /father|\bdad\b|\bson\b|grandson|stepson|brother|uncle|nephew|husband|boyfriend|widower|grandpa|\b(padre|papa|padrino|marido|yerno|progenitor|tutor|(ex)?(padrastro|hijo|hijastro|hermano|hermanastro|gemelo|mellizo|abuelo|yayo|bisabuelo|tatarabuelo|nieto|biznieto|bisnieto|tataranieto|tio|sobrino|primo|suegro|cunado|concunado|consuegro|esposo|novio|prometido|viudo|pupilo|companero|primogenito|ahijado|casado|divorciado|antepasado))\b/;

/** Words written for a woman or a man at once: "Hijo/a", "Aunt or uncle". */
export const isNeutral = (text: string) => /\/|\(a\)|\b(o|or)\b/i.test(text);

/** Null when the words are for anybody: "Parent", "Hijo/a". */
function genderOf(text: string): Gender | null {
    if (isNeutral(text)) return null;
    const she = SHE.test(text);
    return she === HE.test(text) ? null : she ? "f" : "m";
}

export interface Reading {
    tie: Tie;
    gender: Gender | null;
}

/** What the words say that someone is. */
export function read(words: string): Reading | null {
    const text = plain(words);
    if (!text) return null;
    for (const [rule, tie] of RULES) if (rule.test(text)) return { tie: tie(text), gender: genderOf(text) };
    return null;
}

/** The same tie seen from the other side. */
export function reversed(tie: Tie): Tie {
    if (tie.is === "line" || tie.is === "side") return { ...tie, up: tie.up === 0 ? 0 : -tie.up };
    if (tie.is === "kin") return { ...tie, up: tie.up ? -tie.up : tie.up };
    return tie;
}

export interface FamilyTie {
    /** The relationship it comes from. */
    id: string;
    from: string;
    to: string;
    /** What `from` is to `to`. */
    tie: Tie;
    label: string;
    /** What `to` is to `from`, in the author's words. */
    back: string;
    fromGender: Gender | null;
    toGender: Gender | null;
}

/** Kinds of relationship that may be of the family. In the others a "brother"
 *  is one of the order, and a "father" the parish priest. */
const FAMILIAR = new Set(["family", "love"]);

/** The relationships that are ties of the family. */
export function familyTies(relationships: readonly Relationship[]): FamilyTie[] {
    const out: FamilyTie[] = [];
    for (const r of relationships) {
        if (r.from === r.to || !(FAMILIAR.has(r.kind) || r.kind === "" || r.kind === "other")) continue;
        const there = read(r.label);
        const back = r.back ? read(r.back) : null;
        const tie = there?.tie ?? (back && reversed(back.tie)) ?? (r.kind === "family" ? ({ is: "kin", up: null } as const) : null);
        if (!tie) continue;
        // Love is in the family when they are together.
        if (r.kind === "love" && tie.is === "kin" && tie.up === null) continue;
        out.push({
            id: r.id,
            from: r.from,
            to: r.to,
            tie,
            label: r.label,
            // One word for both, unless it is only for a woman or a man.
            back: r.back || (r.mutual && !there?.gender && tie.is !== "line" && tie.is !== "side" && !(tie.is === "kin" && tie.up) ? r.label : ""),
            fromGender: there?.gender ?? null,
            toGender: back?.gender ?? null,
        });
    }
    return out;
}
