/// Character names in the editor: each one is drawn inside a faint box of its
/// character's colour.
///
/// The marks are decorations, so nothing is added to the text and compiling
/// is not affected. They follow the typing: only the paragraphs an edit
/// touched are searched again.
///
/// The names come from the backend (see `src-tauri/src/characters/names.rs`,
/// which counts them with the same rules) and are shared by every editor;
/// `CharactersProvider` sets them whenever they change.

import { Extension } from "@tiptap/core";
import type { Node as PmNode } from "@tiptap/pm/model";
import { Plugin, PluginKey, type Transaction } from "@tiptap/pm/state";
import { Decoration, DecorationSet, type EditorView } from "@tiptap/pm/view";

export interface NamedCharacter {
    id: string;
    color: string;
    names: string[];
}

// ---------------------------------------------------------------------------
// Finding names
// ---------------------------------------------------------------------------

/** What Rust's regex calls a word character. */
const WORD = "[\\p{Alphabetic}\\p{M}\\p{Nd}\\p{Pc}\\p{Join_Control}]";

let nameRe: RegExp | null = null;
let owners = new Map<string, NamedCharacter>();
/** Single words of every name, for the spell checker. */
let nameWords = new Set<string>();
let current = "";

const key = (name: string) => name.trim().replace(/\s+/g, " ").toLowerCase();

/** Lower-case letters also match their capital, so "Rosa" is found in "ROSA"
 *  but not in "rosa". */
function pattern(name: string): string {
    let out = "";
    for (const c of name) {
        if (c === " ") {
            out += "[ \\t\\u00a0]+";
            continue;
        }
        const upper = c.toUpperCase();
        if (c === c.toLowerCase() && upper !== c && [...upper].length === 1) out += `[${c}${upper}]`;
        else out += c.replace(/[\\^$.*+?()[\]{}|/]/g, "\\$&");
    }
    return out;
}

function compile(characters: NamedCharacter[]) {
    owners = new Map();
    nameWords = new Set();
    const names: string[] = [];
    for (const c of characters) {
        for (const name of c.names) {
            owners.set(key(name), c);
            names.push(name);
            for (const w of key(name).split(" ")) nameWords.add(w);
        }
    }
    // Longest first, so "Elena Ruiz" is one name and not "Elena".
    names.sort((a, b) => [...b].length - [...a].length);
    nameRe = names.length ? new RegExp(`(?<!${WORD})(?:${names.map(pattern).join("|")})(?!${WORD})`, "gu") : null;
}

/** True when a word is part of some character's name. */
export function isNameWord(word: string): boolean {
    return nameWords.has(word.toLowerCase());
}

// ---------------------------------------------------------------------------
// Drawing them
// ---------------------------------------------------------------------------

const views = new Set<EditorView>();
const marksKey = new PluginKey<DecorationSet>("sfCharacters");

/** Replace the characters and redraw every editor, if anything changed. */
export function setNamedCharacters(characters: NamedCharacter[]) {
    const next = JSON.stringify(characters.map((c) => [c.id, c.color, c.names]));
    if (next === current) return;
    current = next;
    compile(characters);
    views.forEach((v) => v.dispatch(v.state.tr.setMeta(marksKey, "refresh")));
}

/** Marks for one paragraph, heading… at `pos`. */
function marksIn(block: PmNode, pos: number): Decoration[] {
    if (!nameRe) return [];
    // One character per position: text as is, every leaf as one char.
    const text = block.textBetween(0, block.content.size, undefined, "￼");
    const out: Decoration[] = [];
    for (const m of text.matchAll(nameRe)) {
        const owner = owners.get(key(m[0]));
        if (!owner) continue;
        const from = pos + 1 + m.index;
        out.push(
            Decoration.inline(from, from + m[0].length, {
                class: "sf-character",
                style: `--character: ${owner.color}`,
            }),
        );
    }
    return out;
}

function markAll(doc: PmNode): DecorationSet {
    const out: Decoration[] = [];
    doc.descendants((node, pos) => {
        if (!node.isTextblock) return true;
        out.push(...marksIn(node, pos));
        return false;
    });
    return DecorationSet.create(doc, out);
}

/** Search again only the blocks this edit touched. */
function remark(set: DecorationSet, tr: Transaction): DecorationSet {
    const touched = new Map<number, PmNode>();
    tr.mapping.maps.forEach((map, i) => {
        const after = tr.mapping.slice(i + 1);
        map.forEach((_from, _to, from, to) => {
            const a = Math.max(0, after.map(from, -1) - 1);
            const b = Math.min(tr.doc.content.size, after.map(to, 1) + 1);
            tr.doc.nodesBetween(a, b, (node, pos) => {
                if (!node.isTextblock) return true;
                touched.set(pos, node);
                return false;
            });
        });
    });
    let next = set.map(tr.mapping, tr.doc);
    for (const [pos, block] of touched) {
        next = next.remove(next.find(pos, pos + block.nodeSize)).add(tr.doc, marksIn(block, pos));
    }
    return next;
}

export const SfCharacterMarks = Extension.create({
    name: "sfCharacterMarks",

    addProseMirrorPlugins() {
        return [
            new Plugin<DecorationSet>({
                key: marksKey,
                state: {
                    init: (_, state) => markAll(state.doc),
                    apply(tr, set) {
                        if (tr.getMeta(marksKey)) return markAll(tr.doc);
                        return tr.docChanged ? remark(set, tr) : set;
                    },
                },
                props: {
                    decorations(state) {
                        return marksKey.getState(state);
                    },
                },
                view(view) {
                    views.add(view);
                    return {
                        destroy() {
                            views.delete(view);
                        },
                    };
                },
            }),
        ];
    },
});
