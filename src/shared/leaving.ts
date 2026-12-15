/// What has to be stored before ScribeForge closes.
///
/// The text typed a moment ago waits in its editor. Whoever has something
/// like that registers here how to store it, and whoever closes the program
/// (the title bar, an update) asks for it first.

type Store = () => Promise<unknown>;

const stores = new Set<Store>();

/** Returns what removes it. */
export function beforeLeaving(store: Store): () => void {
    stores.add(store);
    return () => void stores.delete(store);
}

/** Nobody waits longer than this for the window to close. */
const PATIENCE_MS = 8000;

/** Store everything that is waiting. It never fails and always ends: the
 *  program has to close in any case. */
export async function storeAll(): Promise<void> {
    const all = Promise.allSettled([...stores].map((store) => store()));
    await Promise.race([all, new Promise((resolve) => window.setTimeout(resolve, PATIENCE_MS))]);
}
