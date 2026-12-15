/// What somebody of the tree is to somebody else: "great-aunt", "cuñado".
///
/// These words change with who they are said of and have no equal from one
/// language to the other, so they are here and not in the table of the
/// interface.

import { isStranger, type Kinfolk, type Union } from "./family";
import { isNeutral, type Gender, type Nature, type Tie } from "./words";

/** Of a woman, of a man, and of whoever it is. */
type Forms = [string, string, string];
interface Vocabulary {
    /** By generations up to who they share, and down from there. */
    blood: Record<string, Forms>;
    half: Forms;
    adopted: (kin: string, gender: Gender | null) => string;
    foster: Record<"1,0" | "0,1", Forms>;
    step: Record<"1,0" | "0,1" | "1,1" | "2,0" | "0,2", Forms>;
    law: Record<"1,0" | "0,1" | "1,1", Forms>;
    byMarriage: (kin: string, gender: Gender | null) => string;
    bonds: Record<NonNullable<Union["bond"]> | "parents", Forms>;
    ancestor: Forms;
    descendant: Forms;
    distant: Forms;
}

const ENGLISH: Vocabulary = {
    blood: {
        "1,0": ["Mother", "Father", "Parent"],
        "2,0": ["Grandmother", "Grandfather", "Grandparent"],
        "3,0": ["Great-grandmother", "Great-grandfather", "Great-grandparent"],
        "4,0": ["Great-great-grandmother", "Great-great-grandfather", "Great-great-grandparent"],
        "0,1": ["Daughter", "Son", "Child"],
        "0,2": ["Granddaughter", "Grandson", "Grandchild"],
        "0,3": ["Great-granddaughter", "Great-grandson", "Great-grandchild"],
        "0,4": ["Great-great-granddaughter", "Great-great-grandson", "Great-great-grandchild"],
        "1,1": ["Sister", "Brother", "Sibling"],
        "2,1": ["Aunt", "Uncle", "Uncle or aunt"],
        "3,1": ["Great-aunt", "Great-uncle", "Great-uncle or great-aunt"],
        "1,2": ["Niece", "Nephew", "Nephew or niece"],
        "1,3": ["Grandniece", "Grandnephew", "Grandnephew or grandniece"],
        "2,2": ["Cousin", "Cousin", "Cousin"],
        "3,2": ["Parent's cousin", "Parent's cousin", "Parent's cousin"],
        "2,3": ["Cousin's daughter", "Cousin's son", "Cousin's child"],
        "3,3": ["Second cousin", "Second cousin", "Second cousin"],
        "4,4": ["Third cousin", "Third cousin", "Third cousin"],
    },
    half: ["Half-sister", "Half-brother", "Half-sibling"],
    adopted: (kin) => `Adoptive ${kin.toLowerCase()}`,
    foster: { "1,0": ["Guardian", "Guardian", "Guardian"], "0,1": ["Ward", "Ward", "Ward"] },
    step: { "1,0": ["Stepmother", "Stepfather", "Stepparent"], "0,1": ["Stepdaughter", "Stepson", "Stepchild"], "1,1": ["Stepsister", "Stepbrother", "Stepsibling"], "2,0": ["Step-grandmother", "Step-grandfather", "Step-grandparent"], "0,2": ["Step-granddaughter", "Step-grandson", "Step-grandchild"] },
    law: {
        "1,0": ["Mother-in-law", "Father-in-law", "Parent-in-law"],
        "0,1": ["Daughter-in-law", "Son-in-law", "Child-in-law"],
        "1,1": ["Sister-in-law", "Brother-in-law", "Sibling-in-law"],
    },
    byMarriage: (kin) => `${kin} by marriage`,
    bonds: {
        married: ["Wife", "Husband", "Spouse"],
        partner: ["Partner", "Partner", "Partner"],
        betrothed: ["Fiancée", "Fiancé", "Betrothed"],
        lover: ["Lover", "Lover", "Lover"],
        former: ["Former partner", "Former partner", "Former partner"],
        parents: ["Mother of their children", "Father of their children", "Parent of their children"],
    },
    ancestor: ["Ancestor", "Ancestor", "Ancestor"],
    descendant: ["Descendant", "Descendant", "Descendant"],
    distant: ["Distant relative", "Distant relative", "Distant relative"],
};

const SPANISH: Vocabulary = {
    blood: {
        "1,0": ["Madre", "Padre", "Padre o madre"],
        "2,0": ["Abuela", "Abuelo", "Abuelo o abuela"],
        "3,0": ["Bisabuela", "Bisabuelo", "Bisabuelo o bisabuela"],
        "4,0": ["Tatarabuela", "Tatarabuelo", "Tatarabuelo o tatarabuela"],
        "0,1": ["Hija", "Hijo", "Hijo o hija"],
        "0,2": ["Nieta", "Nieto", "Nieto o nieta"],
        "0,3": ["Bisnieta", "Bisnieto", "Bisnieto o bisnieta"],
        "0,4": ["Tataranieta", "Tataranieto", "Tataranieto o tataranieta"],
        "1,1": ["Hermana", "Hermano", "Hermano o hermana"],
        "2,1": ["Tía", "Tío", "Tío o tía"],
        "3,1": ["Tía abuela", "Tío abuelo", "Tío abuelo o tía abuela"],
        "1,2": ["Sobrina", "Sobrino", "Sobrino o sobrina"],
        "1,3": ["Sobrina nieta", "Sobrino nieto", "Sobrino nieto o sobrina nieta"],
        "2,2": ["Prima", "Primo", "Primo o prima"],
        "3,2": ["Tía segunda", "Tío segundo", "Tío segundo o tía segunda"],
        "2,3": ["Sobrina segunda", "Sobrino segundo", "Sobrino segundo o sobrina segunda"],
        "3,3": ["Prima segunda", "Primo segundo", "Primo segundo o prima segunda"],
        "4,4": ["Prima tercera", "Primo tercero", "Primo tercero o prima tercera"],
    },
    half: ["Media hermana", "Medio hermano", "Medio hermano o hermana"],
    adopted: (kin, gender) => `${kin} ${gender === "f" ? "adoptiva" : "adoptivo"}`,
    foster: { "1,0": ["Tutora", "Tutor", "Tutor o tutora"], "0,1": ["Pupila", "Pupilo", "Pupilo o pupila"] },
    step: { "1,0": ["Madrastra", "Padrastro", "Padrastro o madrastra"], "0,1": ["Hijastra", "Hijastro", "Hijastro o hijastra"], "1,1": ["Hermanastra", "Hermanastro", "Hermanastro o hermanastra"], "2,0": ["Abuelastra", "Abuelastro", "Abuelastro o abuelastra"], "0,2": ["Nietastra", "Nietastro", "Nietastro o nietastra"] },
    law: { "1,0": ["Suegra", "Suegro", "Suegro o suegra"], "0,1": ["Nuera", "Yerno", "Yerno o nuera"], "1,1": ["Cuñada", "Cuñado", "Cuñado o cuñada"] },
    byMarriage: (kin, gender) => `${kin} ${gender === "f" ? "política" : "político"}`,
    bonds: {
        married: ["Esposa", "Esposo", "Esposo o esposa"],
        partner: ["Pareja", "Pareja", "Pareja"],
        betrothed: ["Prometida", "Prometido", "Prometido o prometida"],
        lover: ["Amante", "Amante", "Amante"],
        former: ["Expareja", "Expareja", "Expareja"],
        parents: ["Madre de sus hijos", "Padre de sus hijos", "Padre o madre de sus hijos"],
    },
    ancestor: ["Antepasada", "Antepasado", "Antepasado"],
    descendant: ["Descendiente", "Descendiente", "Descendiente"],
    distant: ["Pariente lejana", "Pariente lejano", "Pariente lejano"],
};

const vocabulary = (language: string) => (language === "es" ? SPANISH : ENGLISH);
const formOf = (forms: Forms, gender: Gender | null) => forms[gender === "f" ? 0 : gender === "m" ? 1 : 2];

/** Where each tie beside the line is in the vocabulary. */
const SIDES: Record<string, string> = { "2": "3,1", "1": "2,1", "0": "2,2", "-1": "1,2", "-2": "1,3" };

/** The word for a tie, to write it in a relationship: what `words.ts` reads
 *  back as the same tie. Null for the ones that only the author can name. */
export function wordFor(tie: Tie, gender: Gender | null, language: string): string | null {
    const words = vocabulary(language);
    const form = (f: Forms | undefined) => (f ? formOf(f, gender) : null);
    if (tie.is === "union") return form(words.bonds[tie.bond]);
    if (tie.is === "side") return form(words.blood[SIDES[tie.up]]);
    if (tie.is === "kin") return null;
    if (tie.is === "sibling") return form(tie.nature === "half" ? words.half : tie.nature === "step" ? words.step["1,1"] : words.blood["1,1"]);
    const at = tie.up > 0 ? `${tie.up},0` : `0,${-tie.up}`;
    const near = at as "1,0" | "0,1";
    if (Math.abs(tie.up) === 1 && tie.nature === "step") return form(words.step[near]);
    if (Math.abs(tie.up) === 1 && tie.nature === "foster") return form(words.foster[near]);
    const kin = form(words.blood[at]);
    return kin && tie.nature === "adopted" ? words.adopted(kin, gender) : kin;
}

interface Up {
    steps: number;
    nature: Nature;
}

/** Answers what one is to another in a family. */
export class Kin {
    private readonly words: Vocabulary;
    private readonly tops = new Map<string, Map<string, Up>>();
    /** Siblings without parents share this in their place. */
    private readonly nobody = new Map<string, string>();

    constructor(
        private readonly folk: Kinfolk,
        language: string,
    ) {
        this.words = vocabulary(language);
        for (const f of folk.families) if (!f.parents.length) for (const c of f.children) this.nobody.set(c, f.id);
    }

    /** Everybody over someone, with how far. */
    private over(id: string): Map<string, Up> {
        const known = this.tops.get(id);
        if (known) return known;
        const out = new Map<string, Up>([[id, { steps: 0, nature: "blood" }]]);
        for (const [at, { steps, nature }] of out) {
            for (const p of this.folk.parents.get(at) ?? []) if (!out.has(p.parent)) out.set(p.parent, { steps: steps + 1, nature: p.nature === "blood" ? nature : nature === "blood" ? p.nature : nature });
            const none = this.nobody.get(at);
            if (none && !out.has(none)) out.set(none, { steps: steps + 1, nature });
        }
        this.tops.set(id, out);
        return out;
    }

    private blood(who: string, to: string): { up: number; down: number; nature: Nature; shared: number } | null {
        const [a, b] = [this.over(who), this.over(to)];
        let best: { up: number; down: number; nature: Nature; shared: number } | null = null;
        for (const [id, up] of b) {
            const down = a.get(id);
            if (!down) continue;
            const far = up.steps + down.steps;
            if (best && far === best.up + best.down) best.shared++;
            if (best && far >= best.up + best.down) continue;
            best = { up: up.steps, down: down.steps, nature: up.nature !== "blood" ? up.nature : down.nature, shared: 1 };
        }
        return best;
    }

    private spouses(id: string): string[] {
        return this.folk.unions.filter((u) => u.bond !== "former" && u.bond !== "lover").flatMap((u) => (u.a === id ? [u.b] : u.b === id ? [u.a] : []));
    }

    /** What `who` is to `to`. Null when nothing is known to join them. */
    name(who: string, to: string): string | null {
        if (who === to) return null;
        // The words of the author, unless they are for anybody ("Hijo/a").
        const said = this.folk.said.get(`${who}>${to}`);
        if (said && !isNeutral(said)) return said;
        const { words } = this;
        const gender = this.folk.genders.get(who) ?? null;
        const form = (f: Forms) => formOf(f, gender);
        const union = this.folk.unions.find((u) => (u.a === who && u.b === to) || (u.b === who && u.a === to));
        if (union) return form(words.bonds[union.bond ?? "parents"]);

        const named = (up: number, down: number) => words.blood[`${up},${down}`] ?? (down === 0 ? words.ancestor : up === 0 ? words.descendant : words.distant);
        const blood = this.blood(who, to);
        if (blood) {
            const { up, down, nature } = blood;
            const at = `${up},${down}` as "1,0";
            if (nature === "step" && words.step[at]) return form(words.step[at]);
            if (nature === "foster" && words.foster[at]) return form(words.foster[at]);
            if (up === 1 && down === 1 && nature === "blood" && this.halves(who, to)) return form(words.half);
            return nature === "adopted" && up + down === 1 ? words.adopted(form(named(up, down)), gender) : form(named(up, down));
        }

        // By the marriage of one of the two.
        for (const spouse of this.spouses(to)) {
            const b = this.blood(who, spouse);
            if (!b) continue;
            const at = `${b.up},${b.down}` as "1,0";
            if (at === ("0,1" as string)) return form(words.step["0,1"]);
            return words.law[at] ? form(words.law[at]) : words.byMarriage(form(named(b.up, b.down)), gender);
        }
        for (const spouse of this.spouses(who)) {
            const b = this.blood(spouse, to);
            if (!b) continue;
            const at = `${b.up},${b.down}` as "1,0";
            if (at === "1,0") return form(words.step["1,0"]);
            return words.law[at] ? form(words.law[at]) : words.byMarriage(form(named(b.up, b.down)), gender);
        }
        const parents = (id: string) => (this.folk.parents.get(id) ?? []).map((p) => p.parent);
        if (parents(who).some((p) => this.spouses(p).some((s) => parents(to).includes(s)))) return form(words.step["1,1"]);

        return said || null;
    }

    /** How many steps there are between two, to put the nearest first. */
    far(who: string, to: string): number {
        const own = this.blood(who, to);
        if (own) return own.up + own.down + own.up / 10;
        const by = [...this.spouses(to).map((s) => this.blood(who, s)), ...this.spouses(who).map((s) => this.blood(s, to))].filter((b) => b !== null);
        return by.length ? 1.5 + Math.min(...by.map((b) => b.up + b.down)) : 20;
    }

    /** One parent in common, and another that is not. */
    private halves(a: string, b: string): boolean {
        const of = (id: string) => (this.folk.parents.get(id) ?? []).filter((p) => p.nature === "blood" && !isStranger(p.parent)).map((p) => p.parent);
        const [x, y] = [of(a), of(b)];
        return x.filter((p) => y.includes(p)).length === 1 && (x.length > 1 || y.length > 1) && !(x.length === 1 || y.length === 1);
    }
}
