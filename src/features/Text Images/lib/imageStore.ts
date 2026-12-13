/// The pictures of the open project that the editors have asked for, as data
/// URLs. The bytes of an id never change, so each one is read once.

import { api } from "../../../shared/ipc";

const loading = new Map<string, Promise<string>>();
const loaded = new Map<string, string>();

export function loadTextImage(id: string): Promise<string> {
    let url = loading.get(id);
    if (!url) {
        url = api.getTextImage(id);
        loading.set(id, url);
        url.then(
            (data) => loaded.set(id, data),
            () => loading.delete(id),
        );
    }
    return url;
}

/** The picture, if it has been read already. */
export function loadedTextImage(id: string): string | undefined {
    return loaded.get(id);
}

/** Store a new picture in the project and return its id. */
export async function addTextImage(dataUrl: string): Promise<string> {
    const id = await api.addTextImage(dataUrl);
    loading.set(id, Promise.resolve(dataUrl));
    loaded.set(id, dataUrl);
    return id;
}

/** Another project is going to be opened. */
export function forgetTextImages() {
    loading.clear();
    loaded.clear();
}
