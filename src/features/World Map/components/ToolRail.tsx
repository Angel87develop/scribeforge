/// The tools, at the left, and the options of the one in the hand.

import type { ReactNode } from "react";
import { t } from "../../../shared/i18n";
import { IconCursor, IconHand } from "../../../shared/ui/Icons";
import type { ToolId } from "../editor/settings";
import { useEditor } from "../hooks/useEditor";
import { IconBrush, IconLand, IconLetters, IconLine, IconPin, IconRoute, IconRubber, IconRuler, IconStamp } from "./icons";
import { EraserOptions, LineOptions, RulerOptions, TextOptions } from "./options/DrawOptions";
import { LandOptions, TerrainOptions } from "./options/GroundOptions";
import { JourneyOptions } from "./options/JourneyOptions";
import { PlacesOptions } from "./options/PlacesOptions";
import { StampOptions } from "./options/StampOptions";

interface ToolInfo {
    id: ToolId;
    /** English; translated when shown. */
    name: string;
    key: string;
    icon: ReactNode;
    /** It changes nothing, so it can always be used. */
    quiet?: boolean;
    /** Starts another group. */
    first?: boolean;
}

export const TOOLS: ToolInfo[] = [
    { id: "hand", name: "Move around", key: "H", icon: <IconHand size={18} />, quiet: true },
    { id: "select", name: "Select", key: "V", icon: <IconCursor size={18} /> },
    { id: "land", name: "Land and sea", key: "L", icon: <IconLand size={19} />, first: true },
    { id: "terrain", name: "Terrain", key: "B", icon: <IconBrush size={18} /> },
    { id: "stamps", name: "Stamps", key: "S", icon: <IconStamp size={20} /> },
    { id: "lines", name: "Rivers, roads and borders", key: "P", icon: <IconLine size={18} /> },
    { id: "text", name: "Names", key: "T", icon: <IconLetters size={18} /> },
    { id: "eraser", name: "Rubber", key: "E", icon: <IconRubber size={18} /> },
    { id: "places", name: "Places of the book", key: "G", icon: <IconPin size={19} />, first: true },
    { id: "journeys", name: "Journeys", key: "J", icon: <IconRoute size={19} />, quiet: true },
    { id: "ruler", name: "Distances", key: "M", icon: <IconRuler size={18} />, quiet: true },
];

export function ToolRail({ onError }: { onError: (message: string) => void }) {
    const editor = useEditor();
    const { toolId, readOnly } = editor;
    const tool = TOOLS.find(({ id }) => id === toolId)!;
    // What is set for the next name is the same as what its own panel has.
    const writing = toolId === "text" && editor.one?.type === "label";
    const options: Partial<Record<ToolId, ReactNode>> = {
        land: <LandOptions />,
        terrain: <TerrainOptions />,
        stamps: <StampOptions onError={onError} />,
        lines: <LineOptions />,
        text: <TextOptions />,
        eraser: <EraserOptions />,
        places: <PlacesOptions />,
        journeys: <JourneyOptions />,
        ruler: <RulerOptions />,
    };
    return (
        <>
            <nav className="wm-rail" aria-label={t("Tools")}>
                {TOOLS.filter((x) => !readOnly || x.quiet).map(({ id, name, key, icon, first }) => (
                    <button key={id} type="button" className={first ? "first" : undefined} aria-pressed={id === toolId} title={`${t(name)} (${key})`} aria-label={t(name)} onClick={() => editor.use(id)}>
                        {icon}
                    </button>
                ))}
            </nav>
            {options[toolId] && !writing && (
                <aside className="wm-panel wm-left">
                    <header>
                        <h2>{t(tool.name)}</h2>
                    </header>
                    <div className="wm-body">{options[toolId]}</div>
                </aside>
            )}
        </>
    );
}
