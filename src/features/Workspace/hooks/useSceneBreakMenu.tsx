/// What the Insert menu shows for scene breaks. Choosing a design inserts it
/// at the caret and makes it the one the shortcut uses from then on.

import { useMemo, type Dispatch, type MutableRefObject, type SetStateAction } from "react";
import { api, type CurrentProjectDto } from "../../../shared/ipc";
import { t } from "../../../shared/i18n";
import type { EditorApi } from "../../Editor/editorApi";
import { findDesign } from "../../Scene Breaks/designs";
import { SceneBreakArt, SceneBreakGallery } from "../../Scene Breaks/SceneBreakGallery";
import type { MenuState } from "../menus";

interface Deps {
    /** Design in use. */
    design: string;
    editorApisRef: MutableRefObject<Map<string, EditorApi>>;
    focusedPaneRef: MutableRefObject<string>;
    setProject: Dispatch<SetStateAction<CurrentProjectDto | null>>;
    setStatus: (message: string) => void;
    setError: (message: string | null) => void;
}

export function useSceneBreakMenu({
    design,
    editorApisRef,
    focusedPaneRef,
    setProject,
    setStatus,
    setError,
}: Deps): MenuState["sceneBreak"] {
    return useMemo(() => {
        async function choose(next: string) {
            editorApisRef.current.get(focusedPaneRef.current)?.insertSceneBreak(next);
            try {
                const stored = await api.setSceneBreak(next);
                setProject((p) => p && { ...p, scene_break: stored });
                setStatus(t("Ctrl+Alt+Enter now inserts “{name}”.", { name: t(findDesign(stored).name) }));
            } catch (e) {
                setError(String(e));
            }
        }
        return {
            preview: <SceneBreakArt design={findDesign(design)} />,
            gallery: (close) => (
                <SceneBreakGallery
                    value={design}
                    onChoose={(next) => {
                        close();
                        void choose(next);
                    }}
                    footer={t("The style you choose is inserted, and Ctrl+Alt+Enter uses it from then on.")}
                />
            ),
        };
    }, [design, editorApisRef, focusedPaneRef, setProject, setStatus, setError]);
}
