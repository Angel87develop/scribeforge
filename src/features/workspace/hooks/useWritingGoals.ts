/// Writing goals shown in the status bar. Refreshed after edits, debounced so
/// typing does not call the backend on every keystroke.

import { useCallback, useEffect, useRef, useState } from "react";
import { api, type WritingGoalsDto } from "../../../shared/ipc";
import { pomodoro } from "../../pomodoro/timer";

export function useWritingGoals() {
    const [goals, setGoals] = useState<WritingGoalsDto | null>(null);

    const refreshGoals = useCallback(() => {
        api.getWritingGoals()
            .then(setGoals)
            .catch(() => undefined);
    }, []);

    // The pomodoro counts the words of each sprint from the session counter.
    useEffect(() => pomodoro.setSessionWords(goals?.session_added), [goals]);

    const goalsTimer = useRef<number | null>(null);
    const scheduleGoals = useCallback(() => {
        if (goalsTimer.current !== null) return;
        goalsTimer.current = window.setTimeout(() => {
            goalsTimer.current = null;
            refreshGoals();
        }, 1500);
    }, [refreshGoals]);

    return { goals, setGoals, refreshGoals, scheduleGoals };
}
