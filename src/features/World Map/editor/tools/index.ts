/// The tools by their name.

import type { MapEditor } from "../MapEditor";
import type { ToolId } from "../settings";
import type { Tool } from "../tool";
import { EraserTool } from "./eraser";
import { JourneyTool } from "./journeys";
import { LandTool } from "./land";
import { LineTool } from "./lines";
import { PlacesTool } from "./places";
import { RulerTool } from "./ruler";
import { HandTool, SelectTool } from "./select";
import { StampTool } from "./stamps";
import { TerrainTool } from "./terrain";
import { TextTool } from "./text";

const TOOLS: Record<ToolId, new (editor: MapEditor) => Tool> = {
    hand: HandTool,
    select: SelectTool,
    land: LandTool,
    terrain: TerrainTool,
    stamps: StampTool,
    lines: LineTool,
    text: TextTool,
    places: PlacesTool,
    journeys: JourneyTool,
    ruler: RulerTool,
    eraser: EraserTool,
};

export const toolOf = (id: ToolId, editor: MapEditor): Tool => new TOOLS[id](editor);
