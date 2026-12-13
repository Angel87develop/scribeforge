/// The panel beside the picture that is selected in the text: how it sits with
/// the text, its width, its opacity.
///
/// The sliders draw the picture as they move; the document changes when they
/// are released, so each change is one step to undo.

import { useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { Editor } from "@tiptap/core";
import type { Transaction } from "@tiptap/pm/state";
import type { ImageAlign, TextImage } from "../../shared/ipc";
import { t } from "../../shared/i18n";
import { IconAlignCenter, IconAlignLeft, IconAlignRight, IconReplace, IconTrash } from "../../shared/ui/Icons";
import {
    alignPicture,
    changeLayout,
    MAX_WRAP,
    MIN_WIDTH,
    removePicture,
    setPicture,
    type Picture,
    type PictureLayout,
} from "../Editor/textImageCommands";
import { pictureView } from "../Editor/TextImageView";
import { scrollerOf } from "../Editor/trackMouse";
import { LayoutIcon } from "./layoutIcons";

const LAYOUTS: { layout: PictureLayout; label: string; hint: string }[] = [
    { layout: "inline", label: "In the sentence", hint: "Moves with the words around it" },
    { layout: "line", label: "Own line", hint: "Between two paragraphs" },
    { layout: "wrap", label: "Wrap text", hint: "The text goes beside it, lined up with it" },
    { layout: "behind", label: "Behind text", hint: "Under the words, which do not move" },
    { layout: "front", label: "In front of text", hint: "Over the words, which do not move" },
    { layout: "page", label: "Full page", hint: "As large as the page" },
];

const ALIGNMENTS: { align: ImageAlign; label: string; Icon: typeof IconAlignLeft }[] = [
    { align: "left", label: "Left", Icon: IconAlignLeft },
    { align: "center", label: "Center", Icon: IconAlignCenter },
    { align: "right", label: "Right", Icon: IconAlignRight },
];

const WIDTH = 296;
/** Distance to the page and to the edges of the window. */
const GAP = 12;

interface Props {
    editor: Editor;
    picture: Picture;
    /** Choose another file for it. */
    onReplace: (pos: number, image: TextImage) => void;
}

export function TextImagePanel({ editor, picture, onReplace }: Props) {
    const { pos, image, layout } = picture;
    const ref = useRef<HTMLDivElement>(null);
    const place = usePlace(editor, pos, ref);

    function change(tr: Transaction | null) {
        if (tr) editor.view.dispatch(tr);
        editor.view.focus();
    }
    const set = (patch: Partial<TextImage>, focus = true) => {
        editor.view.dispatch(setPicture(editor.state, pos, { ...image, ...patch }));
        if (focus) editor.view.focus();
    };
    const preview = (patch: Partial<TextImage>) => pictureView(editor.view, pos)?.show({ ...image, ...patch });

    return createPortal(
        // React events of a portal reach the editor; its own handlers are for
        // clicks on the text.
        <div
            ref={ref}
            className="text-image-panel"
            role="dialog"
            aria-label={t("Picture")}
            style={{ width: WIDTH, ...place }}
            onMouseDown={(e) => {
                e.stopPropagation();
                // The picture stays selected while a button is pressed.
                if (!(e.target instanceof HTMLInputElement)) e.preventDefault();
            }}
            onContextMenu={(e) => e.stopPropagation()}
            onKeyDown={(e) => {
                if (e.key === "Escape") editor.view.focus();
                // From a slider, undoing is for the picture.
                if (!e.ctrlKey && !e.metaKey) return;
                const key = e.key.toLowerCase();
                if (key === "y" || key === "z") e.preventDefault();
                if (key === "y" || (key === "z" && e.shiftKey)) editor.commands.redo();
                else if (key === "z") editor.commands.undo();
            }}
        >
            <div className="text-image-layouts" role="group" aria-label={t("How it sits with the text")}>
                {LAYOUTS.map((l) => (
                    <button
                        key={l.layout}
                        aria-pressed={l.layout === layout}
                        title={t(l.hint)}
                        onClick={() => change(changeLayout(editor.state, picture, l.layout))}
                    >
                        <LayoutIcon layout={l.layout} />
                        <span>{t(l.label)}</span>
                    </button>
                ))}
            </div>

            {layout === "behind" && (
                <p className="text-image-hint">{t("To select it again, click where there are no letters, or Alt+click.")}</p>
            )}

            {layout !== "page" && (
                <Slider
                    label={t("Width")}
                    value={image.width}
                    min={MIN_WIDTH}
                    max={layout === "wrap" ? MAX_WRAP : Math.max(1, image.width)}
                    onMove={(width) => preview({ width })}
                    onCommit={(width, done) => set({ width }, done)}
                />
            )}
            <Slider
                label={t("Opacity")}
                value={image.opacity ?? 1}
                min={0.05}
                max={1}
                onMove={(opacity) => preview({ opacity })}
                onCommit={(opacity, done) => set({ opacity }, done)}
            />

            <div className="text-image-row">
                {layout === "page" ? (
                    <div className="text-image-choice" role="group" aria-label={t("Full page")}>
                        <button aria-pressed={!image.whole} title={t("Cuts what does not fit")} onClick={() => set({ whole: undefined })}>
                            {t("Fill the page")}
                        </button>
                        <button aria-pressed={!!image.whole} title={t("Nothing is cut")} onClick={() => set({ whole: true })}>
                            {t("Whole picture")}
                        </button>
                    </div>
                ) : layout !== "inline" ? (
                    <div className="text-image-choice" role="group" aria-label={t("Alignment")}>
                        {ALIGNMENTS.filter(({ align }) => layout !== "wrap" || align !== "center").map(({ align, label, Icon }) => (
                            <button
                                key={align}
                                aria-pressed={(layout === "line" || layout === "wrap") && (image.align ?? "center") === align}
                                title={t(label)}
                                onClick={() => change(alignPicture(editor.state, picture, align))}
                            >
                                <Icon size={15} />
                            </button>
                        ))}
                    </div>
                ) : null}
                <span className="text-image-spacer" />
                <button className="text-image-tool" title={t("Choose another picture")} onClick={() => onReplace(pos, image)}>
                    <IconReplace size={15} />
                </button>
                <button
                    className="text-image-tool"
                    title={t("Delete picture")}
                    onClick={() => change(removePicture(editor.state, pos))}
                >
                    <IconTrash size={15} />
                </button>
            </div>
        </div>,
        document.body,
    );
}

interface SliderProps {
    label: string;
    /** A fraction; shown as a percentage. */
    value: number;
    min: number;
    max: number;
    onMove: (value: number) => void;
    /** `done` when it was released with the mouse: with the keyboard, it goes
     *  on from here. */
    onCommit: (value: number, done: boolean) => void;
}

function Slider({ label, value, min, max, onMove, onCommit }: SliderProps) {
    /** What is being chosen, until it is released. */
    const [moving, setMoving] = useState<number | null>(null);
    const commit = (done: boolean) => {
        if (moving !== null && moving !== value) onCommit(moving, done);
        setMoving(null);
    };
    const shown = Math.round((moving ?? value) * 100);
    return (
        <label className="text-image-slider">
            <span>{label}</span>
            <input
                type="range"
                min={Math.round(min * 100)}
                max={Math.round(max * 100)}
                value={shown}
                onChange={(e) => {
                    const next = Number(e.target.value) / 100;
                    setMoving(next);
                    onMove(next);
                }}
                onPointerUp={() => commit(true)}
                onKeyUp={() => commit(false)}
                onBlur={() => commit(false)}
            />
            <output>{shown} %</output>
        </label>
    );
}

/** Beside the page, at the height of the picture. Hidden while the picture is
 *  out of sight or the writer is somewhere else. */
function usePlace(editor: Editor, pos: number, ref: React.RefObject<HTMLDivElement>): React.CSSProperties {
    const [place, setPlace] = useState<React.CSSProperties>({ visibility: "hidden" });

    useLayoutEffect(() => {
        const text = editor.view.dom;
        const scroller = scrollerOf(text);
        const update = () => {
            const panel = ref.current;
            const frame = pictureView(editor.view, pos)?.frame.getBoundingClientRect();
            if (!panel || !frame) return;
            const view = scroller.getBoundingClientRect();
            const inSight = frame.bottom > view.top && frame.top < view.bottom;
            const active = text.contains(document.activeElement) || panel.contains(document.activeElement);
            const paper = text.parentElement!.getBoundingClientRect();
            const height = panel.offsetHeight;
            const right = paper.right + GAP;
            const left = paper.left - GAP - WIDTH;
            const fits = right + WIDTH + GAP <= window.innerWidth;
            setPlace({
                visibility: inSight && active ? undefined : "hidden",
                left: fits ? right : left >= GAP ? left : window.innerWidth - WIDTH - GAP,
                top: Math.max(GAP, Math.min(Math.max(frame.top, view.top + GAP), window.innerHeight - height - GAP)),
            });
        };
        // After the element that takes the focus has it.
        const later = () => window.setTimeout(update);
        const resized = new ResizeObserver(update);
        resized.observe(text);
        resized.observe(ref.current!);
        window.addEventListener("scroll", update, true);
        window.addEventListener("resize", update);
        window.addEventListener("focusin", later);
        window.addEventListener("focusout", later);
        editor.on("transaction", update);
        update();
        return () => {
            resized.disconnect();
            window.removeEventListener("scroll", update, true);
            window.removeEventListener("resize", update);
            window.removeEventListener("focusin", later);
            window.removeEventListener("focusout", later);
            editor.off("transaction", update);
        };
    }, [editor, pos, ref]);

    return place;
}
