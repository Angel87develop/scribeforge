/// Open state of the workspace's dialogs and overlays. Each dialog is mounted
/// only while open, so these are plain flags.

import { useState } from "react";
import type { AnyMap } from "../../../shared/ipc";

export function useWorkspaceDialogs() {
    const [compileOpen, setCompileOpen] = useState(false);
    const [prefsOpen, setPrefsOpen] = useState(false);
    const [compositionOpen, setCompositionOpen] = useState(false);
    const [goalsOpen, setGoalsOpen] = useState(false);
    const [statsOpen, setStatsOpen] = useState(false);
    const [findOpen, setFindOpen] = useState(false);
    const [spellingOpen, setSpellingOpen] = useState(false);
    const [timelineOpen, setTimelineOpen] = useState(false);
    const [labelsOpen, setLabelsOpen] = useState(false);
    const [backupsOpen, setBackupsOpen] = useState(false);
    const [bookOpen, setBookOpen] = useState(false);
    const [coverOpen, setCoverOpen] = useState(false);
    /** The map that is open, and the card it opens on. `from`: the one it was
     *  opened from, to go back to it. */
    const [map, setMap] = useState<{ about: AnyMap; focus: string | null; from?: AnyMap } | null>(null);

    return {
        compileOpen,
        setCompileOpen,
        prefsOpen,
        setPrefsOpen,
        compositionOpen,
        setCompositionOpen,
        goalsOpen,
        setGoalsOpen,
        statsOpen,
        setStatsOpen,
        findOpen,
        setFindOpen,
        spellingOpen,
        setSpellingOpen,
        timelineOpen,
        setTimelineOpen,
        labelsOpen,
        setLabelsOpen,
        backupsOpen,
        setBackupsOpen,
        bookOpen,
        setBookOpen,
        coverOpen,
        setCoverOpen,
        map,
        setMap,
    };
}

export type WorkspaceDialogs = ReturnType<typeof useWorkspaceDialogs>;
