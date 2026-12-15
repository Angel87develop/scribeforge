/// Options of the two brushes of the ground.

import { t } from "../../../../shared/i18n";
import { FIRST_WATER, TERRAINS, type Terrain } from "../../engine/ground/raster";
import { paintAll } from "../../engine/ground/brushes";
import type { Theme } from "../../engine/themes";
import { useEditor } from "../../hooks/useEditor";
import { Hint, percent, Section, Segment, Slider } from "../controls";
import { IconBox, IconBrush, IconBucket, IconLasso, IconOval } from "../icons";

export function LandOptions() {
    const editor = useEditor();
    const { act, shape, size, rough } = editor.settings.land;
    const set = (patch: Partial<typeof editor.settings.land>) => editor.set("land", patch);
    const brush = act === "soften" || shape === "brush";
    return (
        <>
            <Section>
                <Segment
                    label={t("What it does")}
                    value={act}
                    options={[
                        { id: "add", name: t("Raise") },
                        { id: "remove", name: t("Sink") },
                        { id: "soften", name: t("Soften") },
                    ]}
                    onChange={(value) => set({ act: value })}
                />
                {act !== "soften" && (
                    <Segment
                        label={t("Shape")}
                        value={shape}
                        options={[
                            { id: "brush", name: t("Brush"), icon: <IconBrush size={17} /> },
                            { id: "box", name: t("Rectangle"), icon: <IconBox size={17} /> },
                            { id: "oval", name: t("Oval"), icon: <IconOval size={17} /> },
                            { id: "lasso", name: t("Freehand"), icon: <IconLasso size={17} /> },
                            { id: "bucket", name: t("Fill"), icon: <IconBucket size={17} /> },
                        ]}
                        onChange={(value) => set({ shape: value })}
                    />
                )}
                {brush && <Slider label={t("Size")} value={size} min={20} max={1600} curve onChange={(value) => set({ size: value })} />}
                {act !== "soften" && shape !== "bucket" && <Slider label={t("Ragged coast")} value={rough} min={0} max={1} step={0.01} show={percent} onChange={(value) => set({ rough: value })} />}
            </Section>
            <Hint>{t("Alt does the opposite. Alt and the wheel change the size.")}</Hint>
        </>
    );
}

/** English; translated when shown. In the order of `TERRAINS`. */
export const TERRAIN_NAMES: Record<Terrain, string> = {
    steppe: "Steppe",
    desert: "Desert",
    snow: "Snow",
    rock: "Rock",
    swamp: "Swamp",
    farm: "Farmland",
    ash: "Ash",
    woods: "Wooded ground",
    jungle: "Jungle",
    shallow: "Shallows",
    deep: "Deep water",
    ice: "Sea ice",
};

function colorsOf(index: number, theme: Theme): readonly [string, string] {
    if (index < FIRST_WATER) return theme.land[index + 1];
    const name = TERRAINS[index];
    return name === "shallow" ? [theme.sea[0], theme.sea[0]] : name === "deep" ? [theme.sea[2], theme.sea[2]] : [theme.ice, theme.ice];
}

export function TerrainOptions() {
    const editor = useEditor();
    const { index, size, strength, soft } = editor.settings.terrain;
    const { theme, ground } = editor;
    const set = (patch: Partial<typeof editor.settings.terrain>) => editor.set("terrain", patch);
    const swatch = (i: number, name: string) => {
        const [dark, light] = colorsOf(i, theme);
        return (
            <button key={i} type="button" role="radio" aria-checked={index === i} onClick={() => set({ index: i })}>
                <i style={{ background: `linear-gradient(135deg, ${light}, ${dark})` }} />
                {t(name)}
            </button>
        );
    };
    const water = index >= FIRST_WATER;
    return (
        <>
            <Section>
                <div className="wm-terrains" role="radiogroup" aria-label={t("Terrain")}>
                    {swatch(-1, "Grass")}
                    {TERRAINS.map((name, i) => swatch(i, TERRAIN_NAMES[name]))}
                </div>
            </Section>
            <Section>
                <Slider label={t("Size")} value={size} min={20} max={1600} curve onChange={(value) => set({ size: value })} />
                <Slider label={t("Strength")} value={strength} min={0.05} max={1} step={0.01} show={percent} onChange={(value) => set({ strength: value })} />
                <Slider label={t("Soft edge")} value={soft} min={0} max={1} step={0.01} show={percent} onChange={(value) => set({ soft: value })} />
                <button type="button" className="wm-wide" onClick={() => editor.reshape(() => paintAll(ground, index, !water))}>
                    {water ? t("Cover all the water") : t("Cover all the land")}
                </button>
            </Section>
            <Hint>{t("Alt and a click take the terrain that is under the pointer.")}</Hint>
        </>
    );
}
