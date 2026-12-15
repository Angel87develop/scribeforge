/// The state of the compile dialog: the chosen documents, format, preset and
/// settings, the title and author, the preview, and the compile itself.
/// Settings are remembered, except that the presets of the writing format and
/// of the book always start from the preferences and the project as they are.

import { useEffect, useMemo, useState } from "react";
import { api, type CompileFormat, type CompilePreset, type CompileRequest, type CompileSettings, type DocumentMetaDto } from "../../../shared/ipc";
import { t } from "../../../shared/i18n";
import { descendants, isFolderKind } from "../../Binder/binderTree";
import { usePreferences } from "../../Preferences/preferences";
import { BOOK_PRESET, FORMATS, LAST_KEY, WRITING_FORMAT_PRESET, loadSaved } from "../lib/compileOptions";

interface Deps {
    binder: DocumentMetaDto[];
    projectName: string;
    author: string | null;
    onClose: () => void;
    onError: (msg: string) => void;
    onCompiled: (path: string) => void;
}

export function useCompileForm({ binder, projectName, author, onClose, onError, onCompiled }: Deps) {
    const { prefs, formatProfiles } = usePreferences();
    const saved = useMemo(loadSaved, []);
    const [presets, setPresets] = useState<CompilePreset[]>([]);
    const [format, setFormat] = useState<CompileFormat>(saved?.format ?? "pdf");
    const [preset, setPreset] = useState(saved?.preset ?? saved?.settings.preset ?? "");
    const [settings, setSettings] = useState<CompileSettings | null>(saved?.settings ?? null);
    const [title, setTitle] = useState(projectName);
    const [authorName, setAuthorName] = useState(author ?? "");
    const [busy, setBusy] = useState(false);
    const [preview, setPreview] = useState<string | null>(null);

    const draft = binder.find((d) => d.kind === "draft_root");
    const research = binder.find((d) => d.kind === "research_root");
    const draftRows = useMemo(() => (draft ? descendants(binder, draft.id) : []), [binder, draft]);
    const researchRows = useMemo(() => (research ? descendants(binder, research.id) : []), [binder, research]);
    const [included, setIncluded] = useState<Set<string>>(() => new Set(draftRows.map((r) => r.meta.id)));

    useEffect(() => {
        api.listCompilePresets()
            .then((list) => {
                setPresets(list);
                // Remembered settings are laid over their preset, so fields
                // added in later versions get their defaults.
                const chosen = list.find((p) => p.id === preset) ?? list[0];
                if (!chosen) return;
                setPreset(chosen.id);
                const follows = chosen.id === WRITING_FORMAT_PRESET || chosen.id === BOOK_PRESET;
                setSettings((s) => (s && !follows ? { ...chosen.settings, ...s } : { ...chosen.settings }));
            })
            .catch((e) => onError(String(e)));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [onError]);

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.key === "Escape") onClose();
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [onClose]);

    const paged = FORMATS.find((f) => f.id === format)?.paged ?? false;
    const canPreview = format === "txt" || format === "markdown" || format === "html";

    function set<K extends keyof CompileSettings>(key: K, value: CompileSettings[K]) {
        setSettings((s) => (s ? { ...s, [key]: value } : s));
        setPreview(null);
    }

    function changeFormat(next: CompileFormat) {
        setFormat(next);
        setPreview(null);
    }

    function applyPreset(id: string) {
        const p = presets.find((x) => x.id === id);
        if (p) {
            setPreset(id);
            setSettings({ ...p.settings });
            setPreview(null);
        }
    }

    /** Checking a folder checks everything inside it. */
    function toggle(meta: DocumentMetaDto, on: boolean) {
        const ids = [meta.id, ...descendants(binder, meta.id).map((r) => r.meta.id)];
        setIncluded((prev) => {
            const next = new Set(prev);
            for (const id of ids) {
                if (on) next.add(id);
                else next.delete(id);
            }
            return next;
        });
        setPreview(null);
    }

    function selectRows(rows: { meta: DocumentMetaDto }[], on: boolean) {
        setIncluded((prev) => {
            const next = new Set(prev);
            for (const r of rows) {
                if (on) next.add(r.meta.id);
                else next.delete(r.meta.id);
            }
            return next;
        });
        setPreview(null);
    }

    /** Preset names come from Rust in English; the writing format preset is
     *  named after the active profile, so its label is rebuilt here. */
    function presetLabel(p: CompilePreset): string {
        if (p.id !== WRITING_FORMAT_PRESET) return t(p.label);
        const name = formatProfiles.find((b) => b.id === prefs?.format.active_profile)?.name;
        return name ? t("Writing Format: {name}", { name: t(name) }) : t(p.label);
    }

    function request(): CompileRequest | null {
        if (!settings) return null;
        return {
            format,
            settings,
            include: [...included],
            title: title.trim() || null,
            author: authorName.trim() || null,
        };
    }

    const selectedDocs = [...draftRows, ...researchRows].filter((r) => included.has(r.meta.id) && !isFolderKind(r.meta.kind));
    const selectedWords = selectedDocs.reduce((n, r) => n + r.meta.word_count, 0);

    async function runPreview() {
        const req = request();
        if (!req) return;
        try {
            setPreview(await api.compilePreview(req));
        } catch (e) {
            onError(String(e));
        }
    }

    /** The cover of the e-book is a picture: it is drawn here, with the title
     *  and the author of the form. */
    async function drawCover() {
        try {
            const { refreshFront } = await import("../../Cover/lib/front");
            await refreshFront({ title: title.trim() || projectName, author: authorName.trim() });
        } catch (e) {
            onError(t("The cover could not be drawn: {error}", { error: String(e) }));
        }
    }

    async function compile() {
        const req = request();
        if (!req) return;
        setBusy(true);
        try {
            localStorage.setItem(LAST_KEY, JSON.stringify({ format, preset, settings }));
            if (format === "epub") await drawCover();
            const path = await api.compileProject(req);
            setBusy(false);
            if (path) {
                onCompiled(path);
                onClose();
            }
        } catch (e) {
            setBusy(false);
            onError(String(e));
        }
    }

    return {
        draft,
        research,
        draftRows,
        researchRows,
        included,
        toggle,
        selectRows,
        presets,
        preset,
        presetLabel,
        format,
        changeFormat,
        settings,
        set,
        applyPreset,
        title,
        setTitle,
        authorName,
        setAuthorName,
        busy,
        preview,
        paged,
        canPreview,
        selectedDocs,
        selectedWords,
        runPreview,
        compile,
    };
}

export type CompileForm = ReturnType<typeof useCompileForm>;
