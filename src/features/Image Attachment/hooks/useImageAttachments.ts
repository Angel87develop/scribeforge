/// The attachments of one document and the actions on them: add (picker or
/// drop), delete, fit, resize, download and copy. Everything is saved inside
/// the `.scri` project file through the backend.

import { useCallback, useEffect, useState } from "react";
import { api, type ImageAttachmentDto } from "../../../shared/ipc";
import { t } from "../../../shared/i18n";
import { FIT_KEY, imageType, readFileAsDataUrl, type Size } from "../lib/imageFiles";

export function useImageAttachments(documentId: string, onError: (msg: string) => void) {
    const [attachments, setAttachments] = useState<ImageAttachmentDto[]>([]);
    const [busy, setBusy] = useState(false);
    const [fit, setFit] = useState(() => localStorage.getItem(FIT_KEY) !== "0");
    const [naturals, setNaturals] = useState<Record<string, Size>>({});

    // Load attachments when the document changes.
    const refresh = useCallback(() => {
        if (!documentId) {
            setAttachments([]);
            return;
        }
        api.listImageAttachments(documentId)
            .then(setAttachments)
            .catch((e) => onError(String(e)));
    }, [documentId, onError]);

    useEffect(() => {
        refresh();
    }, [refresh]);

    /** Record the natural size of an image once it has loaded. */
    const recordNatural = useCallback((id: string, n: Size) => {
        setNaturals((prev) => (prev[id]?.w === n.w && prev[id]?.h === n.h ? prev : { ...prev, [id]: n }));
    }, []);

    async function handleFiles(files: FileList | null) {
        if (!files || files.length === 0) return;
        setBusy(true);
        for (const file of Array.from(files)) {
            const type = imageType(file);
            if (!type) {
                onError(t("“{name}” is not an image (got {type}).", { name: file.name, type: file.type || t("unknown type") }));
                continue;
            }
            try {
                // Files dropped from the system sometimes arrive without a type.
                const blob = file.type === type ? file : new Blob([file], { type });
                const dataUrl = await readFileAsDataUrl(blob);
                const dto = await api.addImageAttachment(documentId, dataUrl, file.name);
                setAttachments((prev) => [...prev, dto]);
            } catch (e) {
                onError(String(e));
            }
        }
        setBusy(false);
    }

    async function handleDelete(att: ImageAttachmentDto) {
        try {
            await api.removeImageAttachment(documentId, att.id);
            setAttachments((prev) => prev.filter((a) => a.id !== att.id));
        } catch (e) {
            onError(String(e));
        }
    }

    function toggleFit() {
        setFit((on) => {
            localStorage.setItem(FIT_KEY, on ? "0" : "1");
            return !on;
        });
    }

    /** Give the image the panel width as its own size (aspect ratio kept). */
    async function handleFit(att: ImageAttachmentDto, room: Size) {
        const n = naturals[att.id] ?? { w: att.display_width, h: att.display_height };
        if (!room.w || !n.w || !n.h) return;
        const w = Math.max(40, Math.min(800, Math.floor(room.w)));
        const h = Math.round((w * n.h) / n.w);
        try {
            const dto = await api.resizeImageAttachment(documentId, att.id, w, h);
            setAttachments((prev) => prev.map((a) => (a.id === att.id ? dto : a)));
        } catch (e) {
            onError(String(e));
        }
    }

    async function handleDownload(att: ImageAttachmentDto) {
        try {
            const saved = await api.exportImageAttachment(att.id);
            if (saved) {
                onError(t("Image saved to {path}", { path: saved }));
            }
        } catch (e) {
            onError(String(e));
        }
    }

    async function handleCopy(att: ImageAttachmentDto) {
        try {
            const resp = await fetch(att.data_url);
            const blob = await resp.blob();
            const item = new ClipboardItem({ [blob.type]: blob });
            await navigator.clipboard.write([item]);
            onError(t("Image copied to clipboard."));
        } catch {
            onError(t("Copy failed — clipboard access was denied."));
        }
    }

    /** Resize while dragging the handle: the view follows at once, the
     *  backend stores the final size. */
    function resizer(att: ImageAttachmentDto) {
        const n = naturals[att.id];
        const aspect = n && n.h ? n.w / n.h : att.display_width / att.display_height;
        return async (newWidth: number) => {
            const w = Math.max(40, Math.min(800, Math.round(newWidth)));
            const h = Math.round(w / aspect);
            setAttachments((prev) =>
                prev.map((a) => (a.id === att.id ? { ...a, display_width: w, display_height: h } : a)),
            );
            try {
                const dto = await api.resizeImageAttachment(documentId, att.id, w, h);
                setAttachments((prev) => prev.map((a) => (a.id === att.id ? dto : a)));
            } catch (e) {
                onError(String(e));
            }
        };
    }

    return {
        attachments,
        busy,
        fit,
        toggleFit,
        naturals,
        recordNatural,
        handleFiles,
        handleDelete,
        handleFit,
        handleDownload,
        handleCopy,
        resizer,
    };
}
