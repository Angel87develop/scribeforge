/// One document in the conflict dialog: where its changes are, the choice to
/// make, and (on request) the differences between the two texts.

import { useEffect, useState } from "react";
import { api, type DiffResult, type MergeItem, type MergeSide } from "../../../shared/ipc";
import { t } from "../../../shared/i18n";

export function ConflictRow({
    item,
    other,
    choice,
    onChoose,
    showDiff,
    onToggleDiff,
    onError,
}: {
    item: MergeItem;
    other: string;
    choice: MergeSide | undefined;
    onChoose: (side: MergeSide) => void;
    showDiff: boolean;
    onToggleDiff: () => void;
    onError: (msg: string) => void;
}) {
    const title = item.title || t("Untitled");
    let where: string;
    let result: string | null = null;
    if (item.change === "local_only") {
        where = item.local_deleted ? t("deleted here") : t("only here");
        result = item.local_deleted ? t("stays deleted") : t("kept");
    } else if (item.change === "remote_only") {
        where = item.remote_deleted ? t("deleted on {device}", { device: other }) : t("only on {device}", { device: other });
        result = item.remote_deleted ? t("deleted") : t("added");
    } else {
        where = item.local_deleted
            ? t("deleted here, changed on {device}", { device: other })
            : item.remote_deleted
              ? t("changed here, deleted on {device}", { device: other })
              : t("on both");
    }
    return (
        <div className="sync-item">
            <div className="sync-item-row">
                <span className="sync-item-title" title={title}>
                    {title}
                </span>
                <span className="sync-item-where">{where}</span>
                {result !== null ? (
                    <span className="sync-item-result">✓ {result}</span>
                ) : (
                    <select value={choice ?? item.suggested} onChange={(e) => onChoose(e.target.value as MergeSide)}>
                        <option value="local">{t("This computer")}</option>
                        <option value="remote">{other}</option>
                        <option value="both">{t("Keep both")}</option>
                    </select>
                )}
                {item.change === "both" && item.comparable && (
                    <button className="subtle" onClick={onToggleDiff}>
                        {showDiff ? t("Hide differences") : t("Show differences")}
                    </button>
                )}
            </div>
            {showDiff && <ConflictDiff id={item.id} other={other} onError={onError} />}
        </div>
    );
}

function ConflictDiff({ id, other, onError }: { id: string; other: string; onError: (msg: string) => void }) {
    const [diff, setDiff] = useState<DiffResult | null>(null);
    useEffect(() => {
        api.syncConflictDiff(id)
            .then(setDiff)
            .catch((e) => onError(String(e)));
    }, [id, onError]);
    return (
        <div className="sync-diff">
            <div className="compare-legend">
                <del>{other}</del>
                <span>→</span>
                <ins>{t("This computer")}</ins>
            </div>
            {!diff ? (
                t("Comparing…")
            ) : (
                <div className="compare-text">
                    {diff.chunks.map((c, i) =>
                        c.kind === "insert" ? (
                            <ins key={i}>{c.text}</ins>
                        ) : c.kind === "delete" ? (
                            <del key={i}>{c.text}</del>
                        ) : (
                            <span key={i}>{c.text}</span>
                        ),
                    )}
                </div>
            )}
        </div>
    );
}
