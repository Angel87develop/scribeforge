/// Writing goals and statistics.
///
/// Mirrors `src-tauri/src/commands/writing.rs`.

import { invoke } from "@tauri-apps/api/core";

export interface WritingGoalsDto {
    project_goal: number;
    session_goal: number;
    /** YYYY-MM-DD or null. */
    deadline: string | null;
    manuscript_words: number;
    session_added: number;
    session_removed: number;
    session_started_at: string;
    today_added: number;
    /** Days left until the deadline, today included. */
    days_left: number | null;
    /** Words a day needed to meet the project goal by the deadline. */
    words_per_day: number | null;
}

export interface WritingGoalsArgs {
    project_goal: number;
    session_goal: number;
    deadline: string | null;
}

export interface DayRow {
    date: string;
    added: number;
    removed: number;
}

export interface WritingStatsDto {
    today: number;
    last_7_days: number;
    last_30_days: number;
    total_added: number;
    total_removed: number;
    days_written: number;
    average_per_writing_day: number;
    current_streak: number;
    longest_streak: number;
    best_day: { date: string; words: number } | null;
    history: DayRow[];
    today_date: string;
}

export const writingApi = {
    // Goals and statistics
    getWritingGoals: (): Promise<WritingGoalsDto> => invoke("get_writing_goals"),
    setWritingGoals: (args: WritingGoalsArgs): Promise<WritingGoalsDto> =>
        invoke("set_writing_goals", { args }),
    resetWritingSession: (): Promise<WritingGoalsDto> => invoke("reset_writing_session"),
    getWritingStats: (): Promise<WritingStatsDto> => invoke("get_writing_stats"),
};
