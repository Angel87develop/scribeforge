/// New versions of ScribeForge, shared through React context: the title bar,
/// the Help menu, the preferences and the dialog all look at the same thing.
///
/// Soon after the program opens, and every hour while it is open, the backend
/// is asked whether it is time to look (once a day, and only if the
/// preferences say so). What it finds is fetched without a word; only when it
/// is ready to install does the title bar say it.

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { api, type UpdateStatus } from "../../shared/ipc";
import { storeAll } from "../../shared/leaving";
import { usePreferences } from "../Preferences/preferences";
import { UpdateDialog } from "./components/UpdateDialog";
import { STOPPED, messageOf } from "./lib/messages";

/** The program opens first; the site can wait. */
const FIRST_LOOK_MS = 6000;
const NEXT_LOOKS_MS = 60 * 60 * 1000;

export interface UpdatesValue {
    /** Null until known (or outside the desktop app). */
    status: UpdateStatus | null;
    /** Asking the site, because the user wanted to. */
    looking: boolean;
    /** Bytes fetched so far. */
    done: number;
    installing: boolean;
    error: string | null;
    open: () => void;
    close: () => void;
    /** Open the dialog and ask the site. */
    look: () => void;
    fetch: () => void;
    stop: () => void;
    install: () => void;
    onExit: (on: boolean) => void;
    skip: () => void;
}

const nothing = () => {};
const UpdatesContext = createContext<UpdatesValue>({
    status: null,
    looking: false,
    done: 0,
    installing: false,
    error: null,
    open: nothing,
    close: nothing,
    look: nothing,
    fetch: nothing,
    stop: nothing,
    install: nothing,
    onExit: nothing,
    skip: nothing,
});

export const useUpdates = () => useContext(UpdatesContext);

export function UpdatesProvider({ children }: { children: ReactNode }) {
    const [status, setStatus] = useState<UpdateStatus | null>(null);
    const [shown, setShown] = useState(false);
    /** Opened to look for a new version, not from the title bar. */
    const [asked, setAsked] = useState(false);
    const [looking, setLooking] = useState(false);
    const [installing, setInstalling] = useState(false);
    const [done, setDone] = useState(0);
    const [error, setError] = useState<string | null>(null);
    const { prefs } = usePreferences();
    const automatic = prefs?.updates.automatic ?? false;
    const language = prefs?.general.language;
    const shownRef = useRef(false);
    shownRef.current = shown;

    /** `quiet`: the user did not ask, so nothing that fails is told. */
    const bring = useCallback(async (quiet: boolean) => {
        setDone(0);
        setStatus((s) => s && { ...s, fetching: true });
        try {
            setStatus(await api.fetchUpdate(setDone));
        } catch (e) {
            if (!(quiet && !shownRef.current) && String(e) !== STOPPED) setError(messageOf(e));
            setStatus(await api.getUpdateStatus().catch(() => null));
        }
    }, []);

    // The notes come in the language of the interface.
    useEffect(() => {
        api.getUpdateStatus().then(setStatus).catch(() => setStatus(null));
    }, [language, automatic]);

    useEffect(() => {
        if (!automatic) return;
        const look = async () => {
            try {
                const next = await api.checkForUpdates(false);
                setStatus(next);
                if (next.found && !next.ready && !next.fetching) await bring(true);
            } catch {
                // No connection, most of the time. It tries again in an hour.
            }
        };
        const first = window.setTimeout(look, FIRST_LOOK_MS);
        const next = window.setInterval(look, NEXT_LOOKS_MS);
        return () => {
            window.clearTimeout(first);
            window.clearInterval(next);
        };
    }, [automatic, bring]);

    const value = useMemo<UpdatesValue>(() => {
        const run = async (what: () => Promise<UpdateStatus>) => {
            setError(null);
            try {
                setStatus(await what());
            } catch (e) {
                setError(messageOf(e));
            }
        };
        return {
            status,
            looking,
            done,
            installing,
            error,
            open: () => {
                setError(null);
                setAsked(false);
                setShown(true);
            },
            close: () => {
                setShown(false);
                // It has been read: it is not told again.
                if (status?.tried) void run(api.forgetUpdate);
            },
            look: async () => {
                setAsked(true);
                setShown(true);
                setLooking(true);
                await run(() => api.checkForUpdates(true));
                setLooking(false);
            },
            fetch: () => {
                setError(null);
                void bring(false);
            },
            stop: () => void api.stopUpdate(),
            install: async () => {
                setError(null);
                setInstalling(true);
                try {
                    await storeAll();
                    await api.installUpdate();
                } catch (e) {
                    setError(messageOf(e));
                    setInstalling(false);
                    setStatus(await api.getUpdateStatus().catch(() => null));
                }
            },
            onExit: (on) => {
                void run(() => api.updateOnExit(on));
                if (on) setShown(false);
            },
            skip: () => {
                void run(api.skipUpdate);
                setShown(false);
            },
        };
    }, [status, looking, done, installing, error, bring]);

    return (
        <UpdatesContext.Provider value={value}>
            {children}
            {shown && status && <UpdateDialog {...value} status={status} asked={asked} />}
        </UpdatesContext.Provider>
    );
}
