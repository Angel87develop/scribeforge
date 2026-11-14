/// Corkboard: Scrivener-style index cards for the children of a folder.
///
/// Each card shows the document title on top and its synopsis as the body.
/// The synopsis is a separate field from the document content, so editing a
/// card never touches the real text. While a document has no synopsis, the
/// card shows the beginning of its text (muted) as a starting point; the
/// first edit turns it into the card's own synopsis.
///
/// - The card title is independent from the document title: editing it never
///   renames the document. Until it is set, the card shows the document title.
/// - Double-click the card header (or press the open button) to open it.
/// - The last card ("+") adds a new document to the folder.
/// - Cards wear their label colour (a stripe, and a tint when "Colour by
///   label" is on) and show their status at the bottom.
/// - Grid mode: drag a card by its icon to reorder the folder.
/// - Freeform mode: drag cards anywhere by their header; positions are
///   saved per document and never change the binder order. "Tidy Up" puts
///   every card back on the grid. Each folder remembers its mode.
///
/// This folder holds everything the corkboard needs:
/// - `hooks/`: excerpts, grid reordering, freeform layout, card fields.
/// - `components/`: the bar, the card.
/// - `lib/`: sizes, the grid and the excerpt helpers.

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { api, type DocumentMetaDto } from "../../shared/ipc";
import { t } from "../../shared/i18n";
import { IconPlus } from "../../shared/ui/Icons";
import { useOrganization } from "../Organization/organization";
import "./corkboard.css";
import "../Organization/organization.css";
import { CARD_H, CARD_W, GAP, PAD, TINT_KEY, modeKey, slot } from "./lib/cardLayout";
import { useExcerpts } from "./hooks/useExcerpts";
import { useGridReorder } from "./hooks/useGridReorder";
import { useFreeLayout } from "./hooks/useFreeLayout";
import { CorkboardBar, type BoardMode } from "./components/CorkboardBar";
import { IndexCard } from "./components/IndexCard";

interface Props {
    folderId: string;
    binder: DocumentMetaDto[];
    /** Opens a card's document (or sub-folder) in this pane. */
    onOpenDocument: (id: string, kind: string) => void;
    onRefresh: () => void;
    onError: (msg: string) => void;
}

export function Corkboard({ folderId, binder, onOpenDocument, onRefresh, onError }: Props) {
    const { labelColor } = useOrganization();
    const children = useMemo(
        () => binder.filter((d) => d.parent === folderId).sort((a, b) => a.order - b.order),
        [binder, folderId],
    );
    const [selected, setSelected] = useState<string | null>(null);
    const [mode, setMode] = useState<BoardMode>(() => (localStorage.getItem(modeKey(folderId)) === "free" ? "free" : "grid"));
    const [tint, setTint] = useState(() => localStorage.getItem(TINT_KEY) !== "0");
    const boardRef = useRef<HTMLDivElement>(null);
    const [cols, setCols] = useState(4);
    const free = mode === "free";

    const excerpts = useExcerpts(children);
    const grid = useGridReorder(folderId, children, onRefresh, onError);
    const layout = useFreeLayout(folderId, children, cols, free, setSelected, onRefresh, onError);

    useEffect(() => {
        setMode(localStorage.getItem(modeKey(folderId)) === "free" ? "free" : "grid");
    }, [folderId]);

    // Columns that fit, for the default freeform layout.
    useLayoutEffect(() => {
        const el = boardRef.current;
        if (!el) return;
        const measure = () => setCols(Math.max(1, Math.floor((el.clientWidth - PAD) / (CARD_W + GAP))));
        measure();
        const ro = new ResizeObserver(measure);
        ro.observe(el);
        return () => ro.disconnect();
    }, []);

    async function addCard() {
        try {
            const meta = await api.createDocument(folderId, "document");
            setSelected(meta.id);
            onRefresh();
        } catch (e) {
            onError(String(e));
        }
    }

    function chooseMode(m: BoardMode) {
        localStorage.setItem(modeKey(folderId), m);
        setMode(m);
    }

    const addPos = free ? slot(children.length, cols) : null;

    return (
        <div className="cork-wrap">
            <CorkboardBar
                mode={mode}
                onMode={chooseMode}
                tint={tint}
                onTint={(on) => {
                    localStorage.setItem(TINT_KEY, on ? "1" : "0");
                    setTint(on);
                }}
                onTidyUp={layout.tidyUp}
            />
            <div
                ref={boardRef}
                className={`corkboard${free ? " free" : ""}`}
                onMouseDown={(e) => {
                    if (e.target === e.currentTarget) setSelected(null);
                }}
                onPointerMove={layout.moveFreeDrag}
                onPointerUp={layout.endFreeDrag}
                onPointerCancel={layout.endFreeDrag}
            >
                {free && (
                    <div
                        className="cork-canvas"
                        style={{ width: layout.canvas.w, height: Math.max(layout.canvas.h, (addPos?.y ?? 0) + CARD_H + PAD) }}
                    />
                )}
                {children.map((d) => {
                    const pos = layout.positions[d.id];
                    const hint = grid.dropHint?.id === d.id ? ` drop-${grid.dropHint.side}` : "";
                    return (
                        <IndexCard
                            key={d.id}
                            meta={d}
                            excerpt={excerpts[d.id] ?? ""}
                            selected={selected === d.id}
                            labelColor={labelColor(d.labels[0])}
                            tint={tint}
                            extraClass={hint}
                            style={free && pos ? { left: pos.x, top: pos.y, zIndex: selected === d.id ? 2 : 1 } : undefined}
                            onHeadPointerDown={(e) => layout.startFreeDrag(e, d.id)}
                            gripProps={free ? undefined : grid.gripProps(d)}
                            cardDropProps={free ? undefined : grid.cardDropProps(d)}
                            onSelect={() => setSelected(d.id)}
                            onOpen={() => onOpenDocument(d.id, d.kind)}
                            onRefresh={onRefresh}
                            onError={onError}
                        />
                    );
                })}
                <button
                    type="button"
                    className="cork-card cork-card-add"
                    style={free && addPos ? { left: addPos.x, top: addPos.y } : undefined}
                    onClick={addCard}
                    title={t("New document in this folder")}
                >
                    <IconPlus size={22} />
                    <span>{t("New card")}</span>
                </button>
            </div>
        </div>
    );
}
