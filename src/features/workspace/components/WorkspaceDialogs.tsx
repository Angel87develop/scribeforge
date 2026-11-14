/// The dialogs and overlays the workspace can open. Each one is mounted only
/// while its flag is set (see useWorkspaceDialogs).

import type { Dispatch, SetStateAction } from "react";
import type { ConflictCopy, CurrentProjectDto, DocumentMetaDto, WritingGoalsDto, SpellingDto } from "../../../shared/ipc";
import { t, tn } from "../../../shared/i18n";
import { CompileDialog } from "../../Compile";
import { FindReplaceDialog } from "../../writing/FindReplaceDialog";
import { PreferencesDialog } from "../../preferences/PreferencesDialog";
import { SpellingDialog } from "../../writing/SpellingDialog";
import { StatsDialog } from "../../writing/StatsDialog";
import { WritingGoalsDialog } from "../../writing/WritingGoalsDialog";
import { BackupsDialog, ConflictCopiesDialog, SyncConflictDialog } from "../../Sync Dialogs";
import { LabelsDialog } from "../../organization/LabelsDialog";
import { TimelineView } from "../../timeline/TimelineView";
import { resetSpellcheck } from "../../editor/Spellcheck";
import { isFolderKind } from "../model";
import type { WorkspaceDialogs } from "../hooks/useWorkspaceDialogs";
import type { ConflictState } from "../hooks/useSyncSession";

interface Props {
    project: CurrentProjectDto;
    binder: DocumentMetaDto[];
    selectedId: string | null;
    selected: DocumentMetaDto | null;
    dialogs: WorkspaceDialogs;
    conflict: ConflictState | null;
    conflictCopies: ConflictCopy[];
    flushEditors: () => Promise<void>;
    refresh: () => Promise<void>;
    textReplaced: () => void;
    selectDoc: (id: string, kind: string) => void;
    setStatus: (message: string) => void;
    setError: (message: string | null) => void;
    setGoals: (goals: WritingGoalsDto) => void;
    setProject: Dispatch<SetStateAction<CurrentProjectDto | null>>;
    onConflictDone: (applied: boolean) => void;
    onReviewCopy: (copy: ConflictCopy) => void;
    onIgnoreCopies: () => void;
}

export function WorkspaceDialogs({
    project,
    binder,
    selectedId,
    selected,
    dialogs,
    conflict,
    conflictCopies,
    flushEditors,
    refresh,
    textReplaced,
    selectDoc,
    setStatus,
    setError,
    setGoals,
    setProject,
    onConflictDone,
    onReviewCopy,
    onIgnoreCopies,
}: Props) {
    const kindOf = (id: string) => binder.find((d) => d.id === id)?.kind ?? "document";
    const markDirty = () => setProject((p) => (p ? { ...p, dirty: true } : p));

    return (
        <>
            {dialogs.compileOpen && (
                <CompileDialog
                    binder={binder}
                    projectName={project.name}
                    author={project.author}
                    onClose={() => dialogs.setCompileOpen(false)}
                    onError={setError}
                    onCompiled={(path) => setStatus(t("Compiled to {path}", { path }))}
                />
            )}

            {dialogs.goalsOpen && (
                <WritingGoalsDialog
                    onClose={() => dialogs.setGoalsOpen(false)}
                    onError={setError}
                    onChanged={(g) => {
                        setGoals(g);
                        markDirty();
                    }}
                />
            )}

            {dialogs.statsOpen && <StatsDialog onClose={() => dialogs.setStatsOpen(false)} onError={setError} />}

            {dialogs.spellingOpen && (
                <SpellingDialog
                    onClose={() => dialogs.setSpellingOpen(false)}
                    onError={setError}
                    onChanged={(s: SpellingDto) => {
                        resetSpellcheck(s.language !== "off");
                        markDirty();
                    }}
                />
            )}

            {dialogs.findOpen && (
                <FindReplaceDialog
                    currentDocumentId={selected && !isFolderKind(selected.kind) ? selected.id : null}
                    currentDocumentTitle={selected && !isFolderKind(selected.kind) ? selected.title : null}
                    flushEditors={flushEditors}
                    onOpenDocument={(id) => selectDoc(id, kindOf(id))}
                    onReplaced={async (count, docs) => {
                        await refresh();
                        textReplaced();
                        setStatus(
                            `${tn(count, "Replaced {n} match", "Replaced {n} matches")} ${tn(docs.length, "in {n} document.", "in {n} documents.")}`,
                        );
                    }}
                    onClose={() => dialogs.setFindOpen(false)}
                    onError={setError}
                />
            )}

            {dialogs.labelsOpen && <LabelsDialog onClose={() => dialogs.setLabelsOpen(false)} />}

            {dialogs.timelineOpen && (
                <TimelineView
                    binder={binder}
                    currentDocumentId={selectedId}
                    onOpenDocument={(id) => {
                        dialogs.setTimelineOpen(false);
                        selectDoc(id, kindOf(id));
                    }}
                    onClose={() => dialogs.setTimelineOpen(false)}
                    onError={setError}
                />
            )}

            {conflict && <SyncConflictDialog copyPath={conflict.copy?.path} onDone={onConflictDone} onError={setError} />}

            {!conflict && conflictCopies.length > 0 && (
                <ConflictCopiesDialog copies={conflictCopies} onReview={onReviewCopy} onIgnore={onIgnoreCopies} />
            )}

            {dialogs.backupsOpen && (
                <BackupsDialog
                    onClose={() => dialogs.setBackupsOpen(false)}
                    onError={setError}
                    onRestored={async () => {
                        dialogs.setBackupsOpen(false);
                        await refresh();
                        textReplaced();
                        setStatus(t("Backup restored."));
                    }}
                />
            )}

            {dialogs.prefsOpen && (
                <PreferencesDialog
                    onClose={() => dialogs.setPrefsOpen(false)}
                    onError={setError}
                    onSaved={() => setStatus(t("Preferences saved"))}
                />
            )}
        </>
    );
}
