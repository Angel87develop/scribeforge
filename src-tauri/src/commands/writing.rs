//! Writing goals and statistics: project goals, deadlines and session counters.

use serde::{Deserialize, Serialize};
use tauri::State;

use crate::errors::{AppError, AppResult};
use crate::state::AppState;

// ---------------------------------------------------------------------------
// Writing goals and statistics
// ---------------------------------------------------------------------------

#[derive(Debug, Clone, Serialize)]
pub struct WritingGoalsDto {
    pub project_goal: u32,
    pub session_goal: u32,
    /// `YYYY-MM-DD`, or null when there is no deadline.
    pub deadline: Option<chrono::NaiveDate>,
    pub manuscript_words: u32,
    pub session_added: u32,
    pub session_removed: u32,
    pub session_started_at: chrono::DateTime<chrono::Utc>,
    pub today_added: u32,
    /// Days left until the deadline, counting today.
    pub days_left: Option<i64>,
    /// Words a day needed to reach the project goal by the deadline.
    pub words_per_day: Option<u32>,
}

fn goals_of(p: &crate::project::model::Project) -> WritingGoalsDto {
    use crate::writing::stats;
    let cfg = &p.manifest.config;
    let today = stats::today();
    let manuscript_words = p.manuscript_word_count();
    let (days_left, words_per_day) = match cfg.deadline {
        Some(deadline) if cfg.project_word_goal > 0 => {
            let (d, w) =
                stats::daily_target(cfg.project_word_goal, manuscript_words, deadline, today);
            (Some(d), w)
        }
        Some(deadline) => (Some((deadline - today).num_days() + 1), None),
        None => (None, None),
    };
    WritingGoalsDto {
        project_goal: cfg.project_word_goal,
        session_goal: cfg.session_word_goal,
        deadline: cfg.deadline,
        manuscript_words,
        session_added: p.session.added,
        session_removed: p.session.removed,
        session_started_at: p.session.started_at,
        today_added: p.stats.added_on(today),
        days_left,
        words_per_day,
    }
}

#[tauri::command]
pub fn get_writing_goals(state: State<'_, AppState>) -> AppResult<WritingGoalsDto> {
    state.with_project(|p| Ok(goals_of(p)))
}

#[derive(Debug, Clone, Deserialize)]
pub struct WritingGoalsArgs {
    pub project_goal: u32,
    pub session_goal: u32,
    /// `YYYY-MM-DD`; empty or null removes the deadline.
    #[serde(default)]
    pub deadline: Option<String>,
}

#[tauri::command]
pub fn set_writing_goals(
    state: State<'_, AppState>,
    args: WritingGoalsArgs,
) -> AppResult<WritingGoalsDto> {
    let deadline = match args.deadline.as_deref().map(str::trim) {
        None | Some("") => None,
        Some(s) => Some(
            chrono::NaiveDate::parse_from_str(s, "%Y-%m-%d")
                .map_err(|_| AppError::Other(format!("invalid deadline: {s}")))?,
        ),
    };
    state.mutate_project(|p| {
        let cfg = &mut p.manifest.config;
        cfg.project_word_goal = args.project_goal.min(100_000_000);
        cfg.session_word_goal = args.session_goal.min(10_000_000);
        cfg.deadline = deadline;
        p.touch();
        Ok(goals_of(p))
    })
}

/// Start a new writing session (the session counter goes back to zero).
#[tauri::command]
pub fn reset_writing_session(state: State<'_, AppState>) -> AppResult<WritingGoalsDto> {
    state.with_project_mut(|p| {
        p.session = crate::writing::stats::SessionStats::default();
        Ok(goals_of(p))
    })
}

#[tauri::command]
pub fn get_writing_stats(
    state: State<'_, AppState>,
) -> AppResult<crate::writing::stats::StatsSummary> {
    state.with_project(|p| Ok(p.stats.summary(crate::writing::stats::today())))
}
