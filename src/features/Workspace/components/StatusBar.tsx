/// The status bar at the bottom of the workspace: the message line, the
/// writing goals, the save and sync state, and where the project lives.

import type { CurrentProjectDto, DocumentMetaDto, SyncStatus, WritingGoalsDto } from "../../../shared/ipc";
import { getLanguage, t } from "../../../shared/i18n";
import { PomodoroButton } from "../../Pomodoro/Pomodoro";
import { ProgressBar } from "../../Writing/ProgressBar";
import { deviceLabel, providerFolderLabel } from "../../Sync Dialogs";

interface Props {
    project: CurrentProjectDto;
    binder: DocumentMetaDto[];
    selected: DocumentMetaDto | null;
    error: string | null;
    status: string;
    goals: WritingGoalsDto | null;
    readOnly: boolean;
    openElsewhere: string | null;
    syncStatus: SyncStatus | null;
    onOpenTargets: () => void;
}

export function StatusBar({
    project,
    binder,
    selected,
    error,
    status,
    goals,
    readOnly,
    openElsewhere,
    syncStatus,
    onOpenTargets,
}: Props) {
    const lang = getLanguage();
    return (
        <div className="status-bar">
            {error && <span className="status-message status-error">{error}</span>}
            {!error && status && <span className="status-message">{status}</span>}
            {!error && !status && selected && (
                <span className="status-message">
                    {t("{n} words — {title}", { n: selected.word_count.toLocaleString(lang), title: selected.title })}
                </span>
            )}
            {!error && !status && !selected && (
                <span className="status-message">
                    {t("{words} words in manuscript · {items} items", {
                        words: project.word_count.toLocaleString(lang),
                        items: binder.length,
                    })}
                </span>
            )}
            <PomodoroButton />
            {goals && (goals.session_goal > 0 || goals.session_added > 0) && (
                <button
                    type="button"
                    className="status-goal"
                    title={
                        goals.session_goal
                            ? t("This session: {n} words written of {goal}. Click for project targets.", {
                                  n: goals.session_added.toLocaleString(lang),
                                  goal: goals.session_goal.toLocaleString(lang),
                              })
                            : t("This session: {n} words written. Click for project targets.", {
                                  n: goals.session_added.toLocaleString(lang),
                              })
                    }
                    onClick={onOpenTargets}
                >
                    {t("Session {n}", { n: goals.session_added.toLocaleString(lang) })}
                    {goals.session_goal > 0 && ` / ${goals.session_goal.toLocaleString(lang)}`}
                    {goals.session_goal > 0 && <ProgressBar size="sm" value={goals.session_added} goal={goals.session_goal} />}
                </button>
            )}
            {goals && goals.project_goal > 0 && (
                <button
                    type="button"
                    className="status-goal"
                    title={
                        goals.words_per_day !== null
                            ? t("{n} words a day to reach the goal by {deadline} ({days} days left)", {
                                  n: goals.words_per_day.toLocaleString(lang),
                                  deadline: goals.deadline ?? "",
                                  days: goals.days_left ?? 0,
                              })
                            : t("Manuscript goal. Click for project targets.")
                    }
                    onClick={onOpenTargets}
                >
                    {t("Manuscript {n} / {goal}", {
                        n: goals.manuscript_words.toLocaleString(lang),
                        goal: goals.project_goal.toLocaleString(lang),
                    })}
                    <ProgressBar size="sm" value={goals.manuscript_words} goal={goals.project_goal} />
                    {goals.words_per_day !== null && goals.words_per_day > 0 && (
                        <span className="status-goal-daily">{t("{n}/day", { n: goals.words_per_day.toLocaleString(lang) })}</span>
                    )}
                </button>
            )}
            {project.dirty && <span className="status-dirty">{t("Unsaved changes")}</span>}
            {openElsewhere !== null && !readOnly && (
                <span className="status-sync-warn" title={t("Writing on both at once may mean choosing between versions later.")}>
                    {t("Also open on {device}", { device: deviceLabel(openElsewhere) })}
                </span>
            )}
            {syncStatus && (
                <span
                    className={`status-sync ${syncStatus.provider ? "cloud" : "local"}`}
                    title={
                        syncStatus.provider
                            ? t("Your cloud app copies this folder to your other computers.")
                            : t("This folder is not synced: the project is only on this computer.")
                    }
                >
                    {syncStatus.provider ? providerFolderLabel(syncStatus.provider) : t("Only on this computer")}
                </span>
            )}
            <span className="status-path" title={project.path}>{project.path}</span>
        </div>
    );
}
