/// Following the pointer from the moment a button goes down until it is
/// released, or Escape leaves everything as it was.

/** How far it moves before a click is a drag. */
const SLACK = 4;

interface Follow {
    move: (e: PointerEvent) => void;
    /** `done` is false after Escape. `moved` is false for a click. */
    end: (done: boolean, moved: boolean, e: PointerEvent | null) => void;
    /** Called on every frame of a drag with the last event. */
    frame?: (last: PointerEvent) => void;
}

export function follow(start: { clientX: number; clientY: number; pointerId: number }, { move, end, frame }: Follow) {
    let last: PointerEvent | null = null;
    let loop = 0;

    const tick = () => {
        if (last) frame?.(last);
        loop = requestAnimationFrame(tick);
    };
    const onMove = (e: PointerEvent) => {
        if (e.pointerId !== start.pointerId) return;
        if (!last) {
            if (Math.hypot(e.clientX - start.clientX, e.clientY - start.clientY) < SLACK) return;
            if (frame) loop = requestAnimationFrame(tick);
        }
        last = e;
        move(e);
    };
    const onUp = (e: PointerEvent) => {
        if (e.pointerId === start.pointerId) finish(e.type === "pointerup", e);
    };
    const onKey = (e: KeyboardEvent) => {
        if (e.key !== "Escape") return;
        e.preventDefault();
        e.stopImmediatePropagation();
        finish(false, null);
    };
    const finish = (done: boolean, e: PointerEvent | null) => {
        cancelAnimationFrame(loop);
        window.removeEventListener("pointermove", onMove, true);
        window.removeEventListener("pointerup", onUp, true);
        window.removeEventListener("pointercancel", onUp, true);
        window.removeEventListener("keydown", onKey, true);
        end(done, last !== null, e);
    };
    window.addEventListener("pointermove", onMove, true);
    window.addEventListener("pointerup", onUp, true);
    window.addEventListener("pointercancel", onUp, true);
    window.addEventListener("keydown", onKey, true);
}

/** Drag something from a list or a button: a copy of its name follows the
 *  pointer. Released over the canvas it is dropped there. */
export function carry(
    e: { clientX: number; clientY: number; pointerId: number; button: number },
    name: string,
    on: { click?: () => void; drop: (clientX: number, clientY: number) => void },
) {
    if (e.button !== 0) return;
    let ghost: HTMLElement | null = null;
    follow(e, {
        move: (m) => {
            if (!ghost) {
                ghost = document.createElement("div");
                ghost.className = "rm-ghost";
                ghost.textContent = name;
                document.body.append(ghost);
            }
            ghost.style.transform = `translate(${m.clientX + 12}px, ${m.clientY + 10}px)`;
        },
        end: (done, moved, m) => {
            ghost?.remove();
            if (!done) return;
            if (!moved) on.click?.();
            else if (m && document.elementFromPoint(m.clientX, m.clientY)?.closest(".rm-canvas")) on.drop(m.clientX, m.clientY);
        },
    });
}
