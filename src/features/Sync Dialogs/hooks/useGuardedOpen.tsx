/// Opens a project, first asking when another computer has it open or has
/// saved a version that has not arrived yet. Render `dialog` where the
/// project can be opened.

import { useCallback, useState } from "react";
import { api, type OpenCheck, type OpenProjectResult } from "../../../shared/ipc";
import { t } from "../../../shared/i18n";
import { OpenCheckDialog } from "../components/OpenCheckDialog";

export function useGuardedOpen(
    onOpened: (r: OpenProjectResult) => void,
    onError: (msg: string) => void,
    onCancelled?: () => void,
) {
    const [pending, setPending] = useState<{ path: string; check: OpenCheck } | null>(null);

    const open = useCallback(
        async (path: string, readOnly = false) => {
            setPending(null);
            try {
                onOpened(await api.openProjectAtPath(path, readOnly));
            } catch (e) {
                onError(t("Failed to open project: {error}", { error: String(e) }));
            }
        },
        [onOpened, onError],
    );

    const request = useCallback(
        async (path: string) => {
            try {
                const check = await api.checkProjectOpen(path);
                if (check.status === "ok") await open(path);
                else setPending({ path, check });
            } catch (e) {
                onError(t("Failed to open project: {error}", { error: String(e) }));
            }
        },
        [open, onError],
    );

    const dialog = pending ? (
        <OpenCheckDialog
            path={pending.path}
            check={pending.check}
            onOpen={(readOnly) => open(pending.path, readOnly)}
            onCancel={() => {
                setPending(null);
                onCancelled?.();
            }}
        />
    ) : null;

    return { request, dialog };
}
