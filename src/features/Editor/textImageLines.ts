/// Lines up the pictures that have text beside them with that text: the top
/// with the capitals of the first line, the bottom with the line of text that
/// ends nearest, making the picture a little larger or smaller for it.
///
/// Only the drawing changes (`--shift` and `--fit`, see `text-images.css`);
/// the document keeps the size that was chosen.
///
/// The pictures over and under the text take no room in it: here the page is
/// made long enough for them too.

import { Plugin } from "@tiptap/pm/state";
import type { EditorView } from "@tiptap/pm/view";

/** A picture changes its size this much at most. */
const MAX_FIT = 0.12;
/** Changing its width can move the text beside it; this many tries. */
const TRIES = 4;

interface FontMetrics {
    ascent: number;
    descent: number;
    capital: number;
}

const fonts = new Map<string, FontMetrics>();
let canvas: CanvasRenderingContext2D | null = null;

function metricsOf(style: CSSStyleDeclaration): FontMetrics {
    const font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    let metrics = fonts.get(font);
    if (!metrics) {
        canvas ??= document.createElement("canvas").getContext("2d")!;
        canvas.font = font;
        const m = canvas.measureText("H");
        metrics = {
            ascent: m.fontBoundingBoxAscent,
            descent: m.fontBoundingBoxDescent,
            capital: m.actualBoundingBoxAscent,
        };
        fonts.set(font, metrics);
    }
    return metrics;
}

/** The blocks that can have a picture beside them; the others go below it. */
const BESIDE = "p, h1, h2, h3, h4, h5, h6, ul, ol";

/** The blocks whose text goes beside a picture, from the first one on. */
function* textBeside(dom: Element): Generator<HTMLElement> {
    for (let e = dom.nextElementSibling; e; e = e.nextElementSibling) {
        if (e.matches(BESIDE)) yield e as HTMLElement;
        else if (!e.matches(".text-image:is([data-layout=wrap], [data-layout=behind], [data-layout=front])")) return;
    }
}

/** The line where the letters of the first line of a block stand. */
function firstBaseline(block: HTMLElement): { baseline: number; capital: number } {
    const text = block.querySelector("p") ?? block;
    const style = getComputedStyle(text);
    const { ascent, descent, capital } = metricsOf(style);
    const height = parseFloat(style.lineHeight) || ascent + descent;
    const top = text.getBoundingClientRect().top + parseFloat(style.paddingTop);
    return { baseline: top + (height - ascent - descent) / 2 + ascent, capital };
}

/** The lines where the letters stand, from the first block down to a height. */
function baselines(dom: Element, bottom: number): number[] {
    const out: number[] = [];
    const range = document.createRange();
    for (const block of textBeside(dom)) {
        if (block.getBoundingClientRect().top > bottom) break;
        out.push(firstBaseline(block).baseline);
        const texts = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
        while (texts.nextNode()) {
            const { descent } = metricsOf(getComputedStyle(texts.currentNode.parentElement!));
            range.selectNodeContents(texts.currentNode);
            for (const rect of range.getClientRects()) out.push(rect.bottom - descent);
        }
    }
    return out;
}

function align(dom: HTMLElement) {
    const first = textBeside(dom).next().value;
    if (!first) {
        dom.style.removeProperty("--shift");
        dom.style.removeProperty("--fit");
        return;
    }
    const { baseline, capital } = firstBaseline(first);
    const rect = dom.getBoundingClientRect();
    const off = baseline - capital - rect.top;
    if (Math.abs(off) > 0.5) {
        const shift = (parseFloat(dom.style.getPropertyValue("--shift")) || 0) + off;
        dom.style.setProperty("--shift", `${shift}px`);
        // Another picture above does not leave it go that high.
        if (Math.abs(dom.getBoundingClientRect().top - (baseline - capital)) > 1) dom.style.removeProperty("--shift");
    }

    /** How far the nearest line is from the bottom of the picture. */
    const gap = () => {
        const { bottom } = dom.getBoundingClientRect();
        const lines = baselines(dom, bottom + 100).map((y) => y - bottom);
        return lines.length ? lines.reduce((a, b) => (Math.abs(b) < Math.abs(a) ? b : a)) : Infinity;
    };
    if (Math.abs(gap()) <= 0.75) return;
    let fit = 1;
    dom.style.setProperty("--fit", "1");
    const natural = dom.getBoundingClientRect().height;
    for (let i = 0; i < TRIES; i++) {
        const rest = gap();
        if (Math.abs(rest) <= 0.75) return;
        fit += rest / natural;
        // The text ends before the picture does: nothing to line it up with.
        if (Math.abs(fit - 1) > MAX_FIT) break;
        dom.style.setProperty("--fit", String(fit));
    }
    if (Math.abs(gap()) > 0.75) dom.style.setProperty("--fit", "1");
}

/** Nothing over or under the text hangs out of the paper. */
function makeRoom(text: HTMLElement) {
    const { top } = text.getBoundingClientRect();
    const floating = text.querySelectorAll(
        ":scope > .text-image:is([data-layout=behind], [data-layout=front]) > .text-image-frame",
    );
    const ends = Array.from(floating, (frame) => frame.getBoundingClientRect().bottom - top);
    text.style.minHeight = ends.length ? `${Math.ceil(Math.max(...ends))}px` : "";
}

/** Keeps them lined up while the text, its size or the window change. */
export function picturesOnTheLines(): Plugin {
    return new Plugin({
        view(view: EditorView) {
            let frame = 0;
            const alignAll = () => {
                frame = 0;
                if (document.body.classList.contains("dragging-picture")) return schedule();
                view.dom.querySelectorAll<HTMLElement>(":scope > .text-image[data-layout=wrap]").forEach(align);
                makeRoom(view.dom);
            };
            const schedule = () => {
                if (!frame) frame = requestAnimationFrame(alignAll);
            };
            // Starts by reporting the size it has.
            const resized = new ResizeObserver(schedule);
            resized.observe(view.dom);
            return {
                update(_, previous) {
                    if (!view.state.doc.eq(previous.doc)) schedule();
                },
                destroy() {
                    resized.disconnect();
                    cancelAnimationFrame(frame);
                },
            };
        },
    });
}
