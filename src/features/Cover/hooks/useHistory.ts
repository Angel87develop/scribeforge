/// A value that can go back to what it was.

import { useCallback, useRef, useState } from "react";

const MOST = 120;
/** Changes of the same thing that follow each other are one step. */
const TOGETHER_MS = 900;

export function useHistory<T>(initial: T) {
    const [value, setValue] = useState(initial);
    const state = useRef({ now: initial, past: [] as T[], future: [] as T[], key: "", at: 0 });

    const show = useCallback((next: T) => {
        state.current.now = next;
        setValue(next);
    }, []);

    /** `key` says what is being changed; without one it is always a new step.
     *  The ones that begin with "#" are one gesture, however long it takes. */
    const change = useCallback(
        (next: T, key = "") => {
            const s = state.current;
            if (Object.is(next, s.now)) return;
            const time = Date.now();
            if (!key || key !== s.key || (key[0] !== "#" && time - s.at > TOGETHER_MS)) {
                s.past.push(s.now);
                if (s.past.length > MOST) s.past.shift();
            }
            s.key = key;
            s.at = time;
            s.future = [];
            show(next);
        },
        [show],
    );

    const move = useCallback(
        (from: "past" | "future", to: "past" | "future"): boolean => {
            const s = state.current;
            if (!s[from].length) return false;
            s[to].push(s.now);
            s.key = "";
            show(s[from].pop()!);
            return true;
        },
        [show],
    );
    const undo = useCallback(() => move("past", "future"), [move]);
    const redo = useCallback(() => move("future", "past"), [move]);
    /** Another value, with nothing before it. */
    const start = useCallback(
        (next: T) => {
            Object.assign(state.current, { past: [], future: [], key: "" });
            show(next);
        },
        [show],
    );

    const { past, future } = state.current;
    return { value, now: state, change, undo, redo, start, canUndo: past.length > 0, canRedo: future.length > 0 };
}
