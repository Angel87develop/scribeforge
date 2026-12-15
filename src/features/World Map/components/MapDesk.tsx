/// An open map with its tools and its panels.

import { useEffect, useMemo, useRef, useState, type MutableRefObject } from "react";
import { api } from "../../../shared/ipc";
import { getLanguage, t } from "../../../shared/i18n";
import type { Ground } from "../engine/ground/raster";
import type { PlaceInfo } from "../engine/scene/pins";
import type { MapEditor } from "../editor/MapEditor";
import { EditorProvider, useChanges, useOpenMap, usePictures } from "../hooks/useEditor";
import { useMapKeys } from "../hooks/useMapKeys";
import * as edit from "../lib/edit";
import type { WorldMap } from "../lib/model";
import { canvasToBlob, drawWholeMap } from "../lib/picture";
import { VARIANTS } from "../engine/sprites";
import { JourneyPanel } from "./JourneyPanel";
import { MapPanel } from "./MapPanel";
import { addOwn } from "./options/StampOptions";
import { SelectionPanel } from "./SelectionPanel";
import { Stage } from "./Stage";
import { useStory } from "./story";
import { TimeBar } from "./TimeBar";
import { ToolRail } from "./ToolRail";
import { TopBar, type PictureWish } from "./TopBar";
import { ZoomBar } from "./ZoomBar";

interface Props {
    map: WorldMap;
    /** Of a map that was just made. */
    ground: Ground | null;
    /** A place to show first. */
    focus: string | null;
    readOnly: boolean;
    places: ReadonlyMap<string, PlaceInfo>;
    flushRef: MutableRefObject<(() => Promise<void>) | null>;
    say: (message: string | null) => void;
    onSaved: (map: WorldMap) => void;
    /** Writes the project to its file. */
    onSave: () => Promise<void>;
    onClose: () => void;
    onMaps: () => void;
    /** Opens the map of the inside of a place, or its sheet. */
    onPlace: (place: string) => void;
}

export function MapDesk(props: Props) {
    const { map, ground, readOnly, flushRef, say, onSaved } = props;
    const open = useOpenMap({ map, ground, readOnly, onSaved, onError: say });
    const flush = open?.saving?.flush;
    useEffect(() => {
        flushRef.current = flush ?? null;
        return () => {
            flushRef.current = null;
        };
    }, [flush, flushRef]);
    if (!open) return <div className="wm-opening">{t("Opening the map…")}</div>;
    return (
        <EditorProvider value={open.editor}>
            <Desk {...props} editor={open.editor} />
        </EditorProvider>
    );
}

/** Room that the panels take, with the space around them. */
const RAIL = 62;
const PANEL = 270;

function Desk({ editor, focus, places, say, onSave, onClose, onMaps, onPlace }: Props & { editor: MapEditor }) {
    useChanges(editor);
    const { rules } = useStory();
    const [styling, setStyling] = useState(false);
    const language = getLanguage();
    usePictures(editor, say);
    useMapKeys(editor, { onSave: () => void onSave(), onClose });

    editor.onOpenPlace = onPlace;
    editor.modes = rules.modes;
    editor.language = language;
    useEffect(() => editor.setPlaces(places), [editor, places]);

    const { toolId, selection, journey } = editor;
    const right = styling || selection.size > 0 || (toolId === "journeys" && journey !== null);
    const left = toolId !== "hand" && toolId !== "select";
    editor.insets = useMemo(() => ({ left: RAIL + (left ? PANEL : 0), right: right ? PANEL + 12 : 12, top: 62, bottom: 58 }), [left, right]);

    // What is picked or painted has its own panel.
    useEffect(() => {
        if (selection.size || toolId === "journeys") setStyling(false);
    }, [selection, toolId]);

    const first = useRef(true);
    useEffect(() => {
        if (!first.current) return;
        first.current = false;
        editor.fit();
        const pin = focus && editor.map.pins.find((p) => p.place === focus);
        if (!pin) return;
        editor.select(new Set([pin.place]));
        editor.goTo(pin.x, pin.y);
    }, [editor, focus]);

    async function save({ width, type }: PictureWish) {
        say(t("Drawing the map…"));
        // The message is seen before the work begins.
        await new Promise((done) => window.setTimeout(done, 60));
        try {
            const canvas = drawWholeMap(editor.map, editor.ground, { theme: editor.theme, pictures: editor.pictures, places, language }, width);
            if (type === "image/jpeg") underPaper(canvas);
            const bytes = new Uint8Array(await (await canvasToBlob(canvas, type)).arrayBuffer());
            canvas.width = canvas.height = 0;
            const path = await api.exportWorldMap(bytes, editor.map.name || t("Map"), type);
            say(path && t("Saved to {path}", { path }));
        } catch (e) {
            say(`${t("The map could not be drawn.")} ${String(e)}`);
        }
    }

    const dropFiles = async (files: File[], at: { x: number; y: number }) => {
        const pictures = files.filter((f) => f.type.startsWith("image/"));
        if (!pictures.length || editor.readOnly) return;
        try {
            const made = await addOwn(editor, pictures);
            const things = made.map((stamp, i) => ({ id: crypto.randomUUID(), stamp, variant: i % VARIANTS, x: Math.round(at.x + i * 40), y: Math.round(at.y + i * 40), size: 300, turn: 0, flip: false, color: null, opacity: 1 }));
            editor.change((m) => edit.add(m, { things }));
            editor.use("select");
            editor.select(new Set(things.map((x) => x.id)));
        } catch {
            say(t("The picture could not be read."));
        }
    };

    return (
        <>
            <Stage editor={editor} onError={say} onFiles={(files, at) => void dropFiles(files, at)} />
            <ToolRail onError={say} />
            <TopBar onClose={onClose} onMaps={onMaps} styling={styling} onStyle={() => (editor.select(edit.NOTHING), setStyling(!styling))} onExport={(wish) => void save(wish)} />
            {styling ? <MapPanel onClose={() => setStyling(false)} onError={say} /> : toolId === "journeys" && journey ? <JourneyPanel /> : <SelectionPanel onOpenPlace={onPlace} />}
            <TimeBar />
            <ZoomBar />
        </>
    );
}

/** A JPEG has no holes: torn edges leave white paper. */
function underPaper(canvas: HTMLCanvasElement) {
    const c = canvas.getContext("2d")!;
    c.globalCompositeOperation = "destination-over";
    c.fillStyle = "#ffffff";
    c.fillRect(0, 0, canvas.width, canvas.height);
}
