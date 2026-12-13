/// Saving the project: the manual save and the autosave loop (its interval
/// comes from the preferences; 30 seconds by default).

import { useCallback, useEffect, type Dispatch, type MutableRefObject, type SetStateAction } from "react";
import { api, isExternalChange, type CurrentProjectDto, type Preferences } from "../../../shared/ipc";
import { t } from "../../../shared/i18n";
import type { EditorApi } from "../../Editor/editorApi";

interface Deps {
    prefs: Preferences | null;
    editorApisRef: MutableRefObject<Map<string, EditorApi>>;
    setProject: Dispatch<SetStateAction<CurrentProjectDto | null>>;
    setStatus: (message: string) => void;
    setError: (message: string | null) => void;
    handleExternalChange: () => void;
}

export function useSaving({ prefs, editorApisRef, setProject, setStatus, setError, handleExternalChange }: Deps) {
    /** True when the file was written. */
    const save = useCallback(async () => {
        try {
            // Flush every open editor's pending edits before writing the file.
            editorApisRef.current.forEach((ed) => ed.flush());
            await api.saveCurrentProject();
            setStatus(t("Project saved"));
            setProject((p) => (p ? { ...p, dirty: false } : p));
            return true;
        } catch (e) {
            if (isExternalChange(e)) handleExternalChange();
            else setError(String(e));
            return false;
        }
    }, [handleExternalChange, editorApisRef, setProject, setStatus, setError]);

    const autosaveOn = prefs?.saving.autosave ?? true;
    const autosaveSecs = prefs?.saving.autosave_interval_secs ?? 30;
    useEffect(() => {
        if (!autosaveOn) return;
        const id = window.setInterval(async () => {
            try {
                const wrote = await api.autosaveProject();
                if (wrote) {
                    setStatus(t("Autosaved"));
                    setProject((p) => (p ? { ...p, dirty: false } : p));
                }
            } catch (e) {
                if (isExternalChange(e)) handleExternalChange();
                else setError(String(e));
            }
        }, Math.max(5, autosaveSecs) * 1000);
        return () => window.clearInterval(id);
    }, [autosaveOn, autosaveSecs, handleExternalChange, setProject, setStatus, setError]);

    return { save };
}
