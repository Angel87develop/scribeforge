/// The pictures of an editor, for the parts drawn by React: the one that is
/// selected, and adding or replacing them with image files.

import { useCallback, useState, type MutableRefObject } from "react";
import type { Editor } from "@tiptap/core";
import type { TextImage } from "../../../shared/ipc";
import { t } from "../../../shared/i18n";
import { addTextImage } from "../../Text Images/lib/imageStore";
import { prepareImage } from "../../Text Images/lib/prepareImage";
import { insertPicture, MIN_WIDTH, round, selectedPicture, setPicture, type Picture } from "../textImageCommands";

/** Ask for image files. Nothing happens when the dialog is cancelled. */
function pickImages(multiple: boolean, onPick: (files: File[]) => void) {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/*";
    input.multiple = multiple;
    input.onchange = () => onPick([...(input.files ?? [])]);
    input.click();
}

const same = (a: Picture | null, b: Picture | null) =>
    a === b || (!!a && !!b && a.pos === b.pos && a.image === b.image && a.layout === b.layout);

export function useTextImages(editorRef: MutableRefObject<Editor | null>, onError?: (message: string) => void) {
    const [picture, setSelected] = useState<Picture | null>(null);

    /** Call it whenever the selection or the document change. */
    const followSelection = useCallback((editor: Editor) => {
        const next = editor.isEditable ? selectedPicture(editor.state) : null;
        setSelected((now) => (same(now, next) ? now : next));
    }, []);

    /** Store a file in the project. Null, after telling why, when it cannot. */
    const store = useCallback(
        async (file: File): Promise<{ id: string; ratio: number; pixels: number } | null> => {
            try {
                const { dataUrl, width, height } = await prepareImage(file);
                return { id: await addTextImage(dataUrl), ratio: round(width / height), pixels: width };
            } catch {
                onError?.(t("“{name}” is not a picture that can be shown.", { name: file.name }));
                return null;
            }
        },
        [onError],
    );

    const addFiles = useCallback(
        async (files: File[]) => {
            for (const file of files) {
                const stored = await store(file);
                const editor = editorRef.current;
                if (!stored || !editor || editor.isDestroyed || !editor.isEditable) continue;
                const { id, ratio, pixels } = stored;
                // Its own size, or the width of the text when it is larger.
                const width = round(Math.max(MIN_WIDTH, Math.min(1, pixels / editor.view.dom.clientWidth)));
                editor.view.dispatch(insertPicture(editor.state, { id, ratio, width }));
                editor.view.focus();
            }
        },
        [store, editorRef],
    );

    const insert = useCallback(() => pickImages(true, (files) => void addFiles(files)), [addFiles]);

    const replace = useCallback(
        (pos: number, image: TextImage) =>
            pickImages(false, async ([file]) => {
                const stored = file && (await store(file));
                const editor = editorRef.current;
                if (!stored || !editor || editor.isDestroyed) return;
                // Only if it is still the one that was going to be replaced.
                const now = selectedPicture(editor.state);
                if (now?.pos !== pos || now.image.id !== image.id) return;
                const { id, ratio } = stored;
                editor.view.dispatch(setPicture(editor.state, pos, { ...now.image, id, ratio }));
                editor.view.focus();
            }),
        [store, editorRef],
    );

    return { picture, followSelection, addFiles, insert, replace };
}
