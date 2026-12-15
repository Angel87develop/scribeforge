/// The window about new versions: what the last one brings, its download, and
/// when to install it. After installing it, what is new.

import { useEffect, type ReactNode } from "react";
import type { NewVersion, UpdateStatus } from "../../../shared/ipc";
import { t } from "../../../shared/i18n";
import { dayOf, megabytes } from "../lib/format";
import { whyNot } from "../lib/messages";
import type { UpdatesValue } from "../updates";
import "../../../shared/styles/dialogs.css";
import "../updates.css";

interface Props extends UpdatesValue {
    status: UpdateStatus;
    /** The user asked to look: how the last one went does not matter now. */
    asked: boolean;
}

export function UpdateDialog(props: Props) {
    const { status, asked, looking, installing, error, close } = props;
    const { found, tried, ready, fetching } = status;

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.key !== "Escape") return;
            // Only this window closes, not the preferences behind it.
            e.stopPropagation();
            if (!installing) close();
        };
        window.addEventListener("keydown", onKey, true);
        return () => window.removeEventListener("keydown", onKey, true);
    }, [close, installing]);

    const later = (
        <button type="button" onClick={close} disabled={installing}>
            {t("Later")}
        </button>
    );
    const done = (
        <button type="button" className="primary" onClick={close} autoFocus>
            {t("Close")}
        </button>
    );

    if (tried && !asked) {
        return tried.done ? (
            <Sheet title={t("ScribeForge is now version {v}", { v: tried.release.version })} onClose={close} buttons={done}>
                <Notes of={tried.release} />
            </Sheet>
        ) : (
            <Sheet
                title={t("Version {v} could not be installed", { v: tried.release.version })}
                onClose={close}
                buttons={
                    <>
                        {later}
                        <button type="button" className="primary" onClick={ready ? props.install : props.look} disabled={installing}>
                            {t("Try again")}
                        </button>
                    </>
                }
            >
                <p>{t("ScribeForge is still version {v} and your projects are as you left them.", { v: status.version })}</p>
                {error && <p className="upd-error">{error}</p>}
            </Sheet>
        );
    }

    if (!status.enabled) {
        return (
            <Sheet title={t("New versions")} onClose={close} buttons={done}>
                <p>{whyNot(status)}</p>
            </Sheet>
        );
    }

    if (looking || !found) {
        return (
            <Sheet title={t("New versions")} onClose={close} buttons={done}>
                {looking ? (
                    <p>{t("Asking the ScribeForge site…")}</p>
                ) : error ? (
                    <p className="upd-error">{error}</p>
                ) : (
                    <p>{t("You have the last version, {v}.", { v: status.version })}</p>
                )}
            </Sheet>
        );
    }

    return (
        <Sheet
            title={t("ScribeForge {v}", { v: found.version })}
            onClose={installing ? undefined : close}
            buttons={
                fetching ? (
                    <>
                        <button type="button" onClick={props.stop}>
                            {t("Stop")}
                        </button>
                        <button type="button" onClick={close}>
                            {t("Go on writing")}
                        </button>
                    </>
                ) : (
                    <>
                        <button type="button" className="subtle upd-skip" onClick={props.skip} disabled={installing}>
                            {t("Skip this version")}
                        </button>
                        {later}
                        {ready && !status.on_exit && (
                            <button type="button" onClick={() => props.onExit(true)} disabled={installing}>
                                {t("When I close ScribeForge")}
                            </button>
                        )}
                        {ready ? (
                            <button type="button" className="primary" onClick={props.install} disabled={installing} autoFocus>
                                {installing ? t("Saving and closing…") : t("Install now")}
                            </button>
                        ) : (
                            <button type="button" className="primary" onClick={props.fetch} autoFocus>
                                {t("Download ({size})", { size: megabytes(found.size) })}
                            </button>
                        )}
                    </>
                )
            }
        >
            <Notes of={found} />
            {fetching && (
                <div className="upd-progress">
                    <progress max={found.size || 1} value={props.done} aria-label={t("Downloading")} />
                    <span>{t("{done} of {all}", { done: megabytes(props.done), all: megabytes(found.size) })}</span>
                </div>
            )}
            {ready && (
                <p className="upd-what">
                    {status.on_exit ? (
                        <>
                            {t("It will be installed when you close ScribeForge.")}{" "}
                            <button type="button" className="upd-link" onClick={() => props.onExit(false)}>
                                {t("Better not")}
                            </button>
                        </>
                    ) : (
                        t("Your project is saved, ScribeForge closes and opens again with the new version. It takes less than a minute.")
                    )}
                </p>
            )}
            {error && <p className="upd-error">{error}</p>}
        </Sheet>
    );
}

function Notes({ of }: { of: NewVersion }) {
    const day = dayOf(of.date);
    return (
        <>
            {day && <p className="upd-day">{day}</p>}
            {of.notes.length > 0 && (
                <ul className="upd-notes">
                    {of.notes.map((note, i) => (
                        <li key={i}>{note}</li>
                    ))}
                </ul>
            )}
        </>
    );
}

function Sheet({ title, buttons, children, onClose }: { title: string; buttons: ReactNode; children: ReactNode; onClose?: () => void }) {
    return (
        <div className="overlay-root" onMouseDown={onClose}>
            <div className="dialog upd-dialog" role="dialog" aria-label={title} onMouseDown={(e) => e.stopPropagation()}>
                <div className="dialog-header">
                    <span className="dialog-title">{title}</span>
                </div>
                <div className="dialog-body">{children}</div>
                <div className="dialog-footer">{buttons}</div>
            </div>
        </div>
    );
}
