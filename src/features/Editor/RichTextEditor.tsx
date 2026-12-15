/// Rich-text editor built on Tiptap (ProseMirror).
///
/// Design goals (vs the previous execCommand editor):
/// - The editor instance is created once per `documentId` (the parent mounts
///   it with `key={doc.id}`) and stays mounted while the document is open —
///   no innerHTML rewrite on autosave, no caret jumps.
/// - Toolbar buttons use `onMouseDown={e => e.preventDefault()}` so the
///   editor never loses focus or selection. Single-click works.
/// - Format state is driven by editor events (`onSelectionUpdate`,
///   `onTransaction`), not by polling `document.queryCommandState`.
/// - Content is converted to/from the Rust `RichDoc` model only at the
///   boundaries (open document, debounced autosave, flush on unmount/switch).
///   Only edits are pushed back: an editor that is remounted after the text
///   changed elsewhere (find and replace, restoring a snapshot) never writes
///   its stale copy over the new one.
/// - Writing aids: spell checking with a suggestions menu on right-click,
///   smart typography, margin comments (when the parent passes `comments`)
///   and typewriter scrolling (from the preferences).
/// - `[[wiki links]]` to other documents, with a title list while typing.
/// - Character names boxed in their character's colour.
/// - Scene breaks; a click on one opens the gallery to change it.
/// - Quotes in several styles, from the Insert menu.
/// - Pictures (see `TextImage.ts`), with a panel for the selected one.
///
/// The pieces live next to it: `formatState.ts` (what the toolbar reads),
/// `editorApi.ts` (the imperative API), `hooks/` (saving and typewriter) and
/// `components/` (spelling menu, link list).

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import type { Editor } from "@tiptap/core";
import Color from "@tiptap/extension-color";
import FontFamily from "@tiptap/extension-font-family";
import Highlight from "@tiptap/extension-highlight";
import TextAlign from "@tiptap/extension-text-align";
import TextStyle from "@tiptap/extension-text-style";
import Underline from "@tiptap/extension-underline";
import StarterKit from "@tiptap/starter-kit";
import type { JSONContent } from "@tiptap/core";
import { api, type CommentDto, type RichDoc } from "../../shared/ipc";
import { usePreferences } from "../Preferences/preferences";
import { SceneBreakPopover } from "../Scene Breaks/SceneBreakPopover";
import { useSceneBreak } from "../Scene Breaks/sceneBreaks";
import { CommentMargin } from "./CommentMargin";
import { richDocToPm } from "./RichDocConversion";
import { SfComment, SfEmDash, SfFontSize, SfParagraphAttrs, SfSmartTypography } from "./SfExtensions";
import { misspelledAt, SfSpellcheck } from "./Spellcheck";
import { onLinkQuery, SfWikiLinks, type LinkQuery } from "./WikiLinks";
import { SfCharacterMarks } from "./CharacterMarks";
import { QUOTE, SfQuote } from "./Quote";
import { changeSceneBreak, leaveSceneBreak, SCENE_BREAK, SfSceneBreak } from "./SceneBreak";
import { SfDocument, SfInlinePicture, SfPicture, SfPictureEditing } from "./TextImage";
import { TextImagePanel } from "../Text Images/TextImagePanel";
import { unwrapPlainText } from "./LineJoin";
import { computeFormatState, type FormatState } from "./formatState";
import { createEditorApi, type EditorApi } from "./editorApi";
import { useDebouncedPush } from "./hooks/useDebouncedPush";
import { useTextImages } from "./hooks/useTextImages";
import { useTypewriter } from "./hooks/useTypewriter";
import { SpellMenu, type SpellMenuState } from "./components/SpellMenu";
import { LinkList } from "./components/LinkList";
import "./editor.css";
import "../Writing/writing.css";
import "../Characters/characters.css";
import "../Scene Breaks/scene-breaks.css";
import "../Quotes/quotes.css";
import "../Text Images/text-images.css";

interface Props {
    /** The document that is edited; the parent remounts per document. */
    documentId?: string;
    initialContent: RichDoc;
    editable?: boolean;
    /** Which split pane this editor belongs to ("primary" | "secondary"). */
    paneId?: string;
    onContentChanged: (doc: RichDoc, wordCount: number) => void;
    registerApi?: (api: EditorApi) => void;
    registerFormatState?: (state: FormatState) => void;
    /** Called when this editor gains focus (for split-pane focus tracking). */
    onFocused?: (paneId: string) => void;
    /** Margin comments of this document; enables the comment margin. */
    comments?: CommentDto[];
    onCommentsChange?: (comments: CommentDto[]) => void;
    onError?: (message: string) => void;
}

export function RichTextEditor({
    documentId,
    initialContent,
    editable = true,
    paneId = "primary",
    onContentChanged,
    registerApi,
    registerFormatState,
    onFocused,
    comments,
    onCommentsChange,
    onError,
}: Props) {
    // Refs so the Tiptap event callbacks always see the latest handlers
    // without forcing the editor instance to be recreated.
    const registerFormatStateRef = useRef(registerFormatState);
    registerFormatStateRef.current = registerFormatState;
    const onFocusedRef = useRef(onFocused);
    onFocusedRef.current = onFocused;
    const paneIdRef = useRef(paneId);
    paneIdRef.current = paneId;

    const commentsRef = useRef(comments);
    commentsRef.current = comments;
    const onCommentsChangeRef = useRef(onCommentsChange);
    onCommentsChangeRef.current = onCommentsChange;
    const [activeComment, setActiveComment] = useState<string | null>(null);
    const commentsOn = comments !== undefined && !!onCommentsChange;
    const commentsOnRef = useRef(commentsOn);
    commentsOnRef.current = commentsOn;

    const sceneBreak = useSceneBreak();
    const sceneBreakRef = useRef(sceneBreak);
    sceneBreakRef.current = sceneBreak;
    /** The scene break being changed. */
    const [breakMenu, setBreakMenu] = useState<{ pos: number; design: string; anchor: DOMRect } | null>(null);
    const breakMenuRef = useRef(breakMenu);
    breakMenuRef.current = breakMenu;

    const { prefs } = usePreferences();
    const typewriter = !!prefs?.editor.typewriter_mode;
    const hostRef = useRef<HTMLDivElement>(null);
    const rowRef = useRef<HTMLDivElement>(null);
    const pointerAtRef = useRef(0);

    const [spellMenu, setSpellMenu] = useState<SpellMenuState | null>(null);
    const [linkQuery, setLinkQuery] = useState<LinkQuery | null>(null);

    const editorRef = useRef<Editor | null>(null);
    const initialPm = useMemo<JSONContent>(() => richDocToPm(initialContent), [initialContent]);

    const images = useTextImages(editorRef, onError);
    const imagesRef = useRef(images);
    imagesRef.current = images;

    const { pushNow, schedulePush } = useDebouncedPush(editorRef, onContentChanged);
    const centerCaret = useTypewriter(typewriter, () => editorRef.current, hostRef, pointerAtRef);

    const editor = useEditor({
        extensions: [
            StarterKit.configure({ document: false, horizontalRule: false, blockquote: false }),
            SfDocument,
            SfPicture,
            SfInlinePicture,
            SfPictureEditing.configure({ addFiles: (files) => void imagesRef.current.addFiles(files) }),
            SfQuote,
            SfSceneBreak.configure({ design: () => sceneBreakRef.current }),
            Underline,
            TextAlign.configure({ types: ["paragraph", "heading", QUOTE] }),
            // TextStyle must come before the extensions that extend it.
            TextStyle,
            FontFamily,
            SfFontSize,
            Color,
            Highlight.configure({ multicolor: true }),
            SfParagraphAttrs,
            SfEmDash,
            SfSmartTypography,
            SfComment,
            SfSpellcheck,
            SfWikiLinks,
            SfCharacterMarks,
        ],
        // No Markdown: typing "# ", "**x**", "- ", "> ", "```"… or pasting
        // Markdown text must stay literal text, never become formatting.
        enableInputRules: false,
        enablePasteRules: false,
        content: initialPm,
        editable,
        autofocus: false,
        editorProps: {
            // The WebView checker would draw a second underline.
            attributes: { spellcheck: "false" },
            // Text copied from a PDF arrives as one line per row; rejoin it
            // so it does not become one paragraph per line.
            transformPastedText: (text) => unwrapPlainText(text),
            handleClickOn: (view, _pos, node, nodePos, event) => {
                if (node.type.name !== SCENE_BREAK || !view.editable || event.button !== 0) return false;
                const dom = view.nodeDOM(nodePos);
                if (!(dom instanceof HTMLElement)) return false;
                setBreakMenu({ pos: nodePos, design: node.attrs.design, anchor: dom.getBoundingClientRect() });
                // The click still selects it, which shows what is changing.
                return false;
            },
        },
        onFocus: () => {
            onFocusedRef.current?.(paneIdRef.current);
            requestAnimationFrame(centerCaret);
        },
        onSelectionUpdate: ({ editor }) => {
            registerFormatStateRef.current?.(computeFormatState(editor));
            if (commentsOnRef.current) {
                const mark = editor.state.selection.$from.marks().find((m) => m.type.name === "comment");
                if (mark?.attrs.id) setActiveComment(String(mark.attrs.id));
            }
            requestAnimationFrame(centerCaret);
        },
        onTransaction: ({ editor }) => {
            registerFormatStateRef.current?.(computeFormatState(editor));
            imagesRef.current.followSelection(editor);
        },
        onUpdate: () => {
            schedulePush();
            requestAnimationFrame(centerCaret);
        },
    });

    editorRef.current = editor;

    // Flush pending edits when unmounting (document switch or app close).
    useEffect(() => {
        return () => pushNow();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // The "[[" title list of this editor.
    useEffect(() => {
        if (!editor) return;
        const view = editor.view;
        onLinkQuery(view, setLinkQuery);
        return () => onLinkQuery(view, null);
    }, [editor]);

    // Expose the imperative API to the parent.
    useEffect(() => {
        if (!editor || !registerApi) return;
        registerApi(
            createEditorApi(editor, {
                documentId,
                flush: pushNow,
                commentsOn: () => commentsOnRef.current,
                comments: () => commentsRef.current,
                emitComments: (c) => onCommentsChangeRef.current?.(c),
                setActiveComment,
                pickImages: () => imagesRef.current.insert(),
            }),
        );
    }, [editor, registerApi, pushNow, documentId]);

    // Follow read-only changes (e.g. the same document opened in the other
    // pane) without recreating the editor or emitting a content update.
    useEffect(() => {
        if (editor && editor.isEditable !== editable) editor.setEditable(editable, false);
    }, [editor, editable]);

    // Announce the initial format state once the editor exists.
    useEffect(() => {
        if (editor) {
            registerFormatStateRef.current?.(computeFormatState(editor));
        }
    }, [editor]);

    // Right-click on an underlined word: suggestions, add to dictionary,
    // ignore. Anywhere else the normal menu shows.
    function onContextMenu(e: React.MouseEvent) {
        if (!editor) return;
        const at = editor.view.posAtCoords({ left: e.clientX, top: e.clientY });
        const hit = at ? misspelledAt(editor.state, at.pos) : null;
        if (!hit) return;
        e.preventDefault();
        setSpellMenu({ x: e.clientX, y: e.clientY, ...hit, suggestions: null });
        api.spellSuggest(hit.word)
            .then((s) => setSpellMenu((m) => (m && m.from === hit.from ? { ...m, suggestions: s } : m)))
            .catch(() => setSpellMenu((m) => (m && m.from === hit.from ? { ...m, suggestions: [] } : m)));
    }

    function replaceWord(menu: SpellMenuState, word: string) {
        setSpellMenu(null);
        if (!editor || !editor.isEditable) return;
        // Only if the word is still where it was when the menu opened.
        if (editor.state.doc.textBetween(menu.from, menu.to) !== menu.word) return;
        editor.view.dispatch(editor.state.tr.insertText(word, menu.from, menu.to));
        editor.commands.focus();
    }

    /** Close the gallery of a scene break, after changing or removing it. */
    const closeBreakMenu = useCallback((design?: string | null) => {
        setBreakMenu(null);
        const editor = editorRef.current;
        const pos = breakMenuRef.current?.pos;
        if (!editor || pos === undefined) return;
        const tr = design === undefined ? leaveSceneBreak(editor.state.tr, pos + 1) : changeSceneBreak(editor.state, pos, design);
        if (tr) editor.view.dispatch(tr);
        editor.view.focus();
    }, []);

    const showMargin = commentsOn && !!editor && (comments?.length ?? 0) > 0;

    return (
        <div
            ref={hostRef}
            className={`rt-editor-host${typewriter ? " typewriter" : ""}${showMargin ? " with-comments" : ""}`}
            onMouseDown={() => {
                pointerAtRef.current = Date.now();
            }}
            onContextMenu={onContextMenu}
        >
            <div ref={rowRef} className="rt-editor-row">
                <EditorContent editor={editor} className="rt-editor-content" />
                {showMargin && editor && (
                    <CommentMargin
                        editor={editor}
                        comments={comments ?? []}
                        onChange={(c) => onCommentsChangeRef.current?.(c)}
                        activeId={activeComment}
                        onActivate={setActiveComment}
                        container={rowRef.current}
                        readOnly={!editable}
                    />
                )}
            </div>
            {linkQuery && editor && <LinkList query={linkQuery} editor={editor} />}
            {breakMenu && (
                <SceneBreakPopover
                    anchor={breakMenu.anchor}
                    value={breakMenu.design}
                    onChoose={(design) => closeBreakMenu(design)}
                    onRemove={() => closeBreakMenu(null)}
                    onClose={closeBreakMenu}
                />
            )}
            {images.picture && editor && editable && (
                <TextImagePanel editor={editor} picture={images.picture} onReplace={images.replace} />
            )}
            {spellMenu && (
                <SpellMenu
                    menu={spellMenu}
                    editable={editable}
                    onReplace={(word) => replaceWord(spellMenu, word)}
                    onClose={() => setSpellMenu(null)}
                />
            )}
        </div>
    );
}
