/// Following the mouse while something is dragged with its button down.

/** How far it moves before a click is a drag. */
const SLACK = 4;
/** Distance to the edges of the view where dragging scrolls it. */
const EDGE = 48;
const MAX_SPEED = 14;

interface Drag {
    /** What scrolls when the mouse gets to its top or bottom. */
    scroller?: Element;
    move: (e: MouseEvent) => void;
    /** The button was released, or Escape pressed to leave everything as it
     *  was. Not `done` either when the mouse never moved. */
    end: (done: boolean) => void;
}

export function trackMouse(start: MouseEvent, { scroller, move, end }: Drag) {
    let last: MouseEvent | null = null;
    let frame = 0;

    const scroll = () => {
        frame = requestAnimationFrame(scroll);
        if (!last || !scroller) return;
        const { top, bottom } = scroller.getBoundingClientRect();
        const over = Math.min(0, last.clientY - top - EDGE) + Math.max(0, last.clientY - bottom + EDGE);
        const before = scroller.scrollTop;
        scroller.scrollTop += Math.max(-MAX_SPEED, Math.min(over / 4, MAX_SPEED));
        if (scroller.scrollTop !== before) move(last);
    };
    const onMove = (e: MouseEvent) => {
        // Released outside the window.
        if (!(e.buttons & 1)) return finish(true);
        if (!last) {
            if (Math.hypot(e.clientX - start.clientX, e.clientY - start.clientY) < SLACK) return;
            document.body.classList.add("dragging-picture");
            frame = requestAnimationFrame(scroll);
        }
        last = e;
        move(e);
    };
    const onUp = () => finish(true);
    const onKey = (e: KeyboardEvent) => {
        if (e.key !== "Escape") return;
        e.preventDefault();
        e.stopImmediatePropagation();
        finish(false);
    };
    const finish = (done: boolean) => {
        cancelAnimationFrame(frame);
        window.removeEventListener("mousemove", onMove, true);
        window.removeEventListener("mouseup", onUp, true);
        window.removeEventListener("keydown", onKey, true);
        document.body.classList.remove("dragging-picture");
        end(done && last !== null);
    };
    window.addEventListener("mousemove", onMove, true);
    window.addEventListener("mouseup", onUp, true);
    window.addEventListener("keydown", onKey, true);
}

/** What scrolls an element. */
export function scrollerOf(element: Element): Element {
    for (let e = element.parentElement; e; e = e.parentElement) {
        if (/auto|scroll/.test(getComputedStyle(e).overflowY)) return e;
    }
    return document.documentElement;
}
