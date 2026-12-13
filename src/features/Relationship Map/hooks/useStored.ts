/// State of the interface that is remembered on this computer.

import { useCallback, useState } from "react";

/** An object in the local storage; what is missing in it is taken from
 *  `initial`. The setter changes only some of it. */
export function useStored<T extends object>(key: string, initial: T): [T, (patch: Partial<T>) => void] {
    const [value, setValue] = useState<T>(() => {
        try {
            return { ...initial, ...(JSON.parse(localStorage.getItem(key) ?? "{}") as Partial<T>) };
        } catch {
            return initial;
        }
    });
    const patch = useCallback(
        (change: Partial<T>) =>
            setValue((v) => {
                const next = { ...v, ...change };
                localStorage.setItem(key, JSON.stringify(next));
                return next;
            }),
        [key],
    );
    return [value, patch];
}
