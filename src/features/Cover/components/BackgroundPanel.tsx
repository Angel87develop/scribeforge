/// What is behind everything: a drawing of the app, a plain colour, a map of
/// the story or a picture of the user.

import { useState } from "react";
import { t } from "../../../shared/i18n";
import { IconImage, IconTrash, IconWorldMap } from "../../../shared/ui/Icons";
import { Section, Slider, Toggle, percent } from "../../World Map/components/controls";
import { IconDice } from "../../World Map/components/icons";
import { ARTS, artOf, type Art } from "../engine/art";
import type { ChangeCover } from "../hooks/useCover";
import { recolor } from "../lib/applyDesign";
import type { Cover, CoverGround } from "../lib/model";
import { useArtThumb } from "../lib/thumbs";
import { MapPicker } from "./MapPicker";
import { PictureFields } from "./PictureFields";

interface Props {
    cover: Cover;
    onChange: ChangeCover;
    /** Asks for a picture and keeps it in the project. */
    onPicture: () => Promise<string | null>;
    onError: (message: string) => void;
}

/** For a plain colour: the background, the letters and another one. */
const PLAIN = [
    ["#f5edda", "#a3271f", "#26211b"],
    ["#1d2b36", "#f1e6cf", "#d08b3c"],
    ["#d8442b", "#16130f", "#f6ead2"],
    ["#e9e4da", "#2f4a3c", "#b4793a"],
    ["#26201d", "#e8dcc3", "#b23a2a"],
    ["#f2c230", "#1b1916", "#ffffff"],
];

const PLAIN_ART = { roles: ["Background", "Letters", "Details"] };

const onGround = (patch: Partial<CoverGround>) => (old: Cover): Cover => ({ ...old, ground: { ...old.ground, ...patch } });

export function BackgroundPanel({ cover, onChange, onPicture, onError }: Props) {
    const { ground } = cover;
    const art = artOf(ground.art);
    const [maps, setMaps] = useState(false);
    const picture = ground.picture;

    const setPicture = (asset: string) => {
        setMaps(false);
        // With some colour over it, so that the letters can be read.
        onChange(onGround({ picture: { zoom: 1, dx: 0, dy: 0, tone: "", shade: 0.25, ...picture, asset } }));
    };
    const roles = (art ?? PLAIN_ART).roles;
    const palettes = art?.palettes ?? PLAIN;
    const colors = roles.map((_, i) => ground.colors[i] ?? palettes[0][i] ?? "#000000");

    return (
        <>
            <Section title={t("Picture")}>
                <div className="wm-row">
                    <button type="button" className="wm-wide" onClick={() => void onPicture().then((id) => id && setPicture(id))}>
                        <IconImage size={14} /> {t("My picture…")}
                    </button>
                    <button type="button" className="wm-wide" aria-pressed={maps} onClick={() => setMaps(!maps)}>
                        <IconWorldMap size={14} /> {t("My map…")}
                    </button>
                </div>
                {maps && <MapPicker onChoose={setPicture} onError={onError} />}
                {picture?.asset && (
                    <>
                        <PictureFields picture={picture} onChange={(patch) => onChange(onGround({ picture: { ...picture, ...patch } }), "ground picture")} />
                        <button type="button" className="wm-wide" onClick={() => onChange(onGround({ picture: undefined }))}>
                            <IconTrash size={14} /> {t("Take the picture away")}
                        </button>
                    </>
                )}
            </Section>

            {!picture?.asset && (
                <Section title={t("Drawing")}>
                    <div className="cv-arts">
                        <button type="button" aria-pressed={!art} title={t("Plain colour")} aria-label={t("Plain colour")} onClick={() => onChange(takeArt(null))}>
                            <i style={{ background: ground.colors[0] }} />
                        </button>
                        {ARTS.map((a) => (
                            <ArtButton key={a.id} art={a} chosen={a === art} onChoose={() => onChange(takeArt(a))} />
                        ))}
                    </div>
                    {art && (
                        <>
                            <button type="button" className="wm-wide" onClick={() => onChange((old) => ({ ...old, ground: { ...old.ground, seed: (old.ground.seed % 9973) + 1 } }))}>
                                <IconDice size={15} /> {t("Draw it another way")}
                            </button>
                            <Slider label={t("Size of the drawing")} value={ground.scale} min={0.5} max={2} step={0.05} curve show={percent} onChange={(scale) => onChange(onGround({ scale }), "scale")} />
                        </>
                    )}
                </Section>
            )}

            <Section title={t("Colours")}>
                <div className="cv-palettes">
                    {palettes.map((palette) => (
                        <button key={palette.join()} type="button" aria-label={t("Other colours")} aria-pressed={palette.join() === colors.join()} onClick={() => onChange((old) => recolor(old, [...palette]))}>
                            {palette.map((color, i) => (
                                <i key={i} style={{ background: color }} />
                            ))}
                        </button>
                    ))}
                </div>
                <div className="cv-roles">
                    {roles.map((role, i) => (
                        <label key={i} title={t(role)}>
                            <input type="color" value={colors[i]} onChange={(e) => onChange((old) => recolor(old, Object.assign([...colors], { [i]: e.target.value })), `color ${i}`)} />
                            <span>{t(role)}</span>
                        </label>
                    ))}
                </div>
            </Section>

            <Section title={t("Paper")}>
                <Slider label={t("Grain")} value={ground.grain} min={0} max={1} step={0.05} show={percent} onChange={(grain) => onChange(onGround({ grain }), "grain")} />
                {(art || picture?.asset) && <Toggle label={t("Only on the front")} value={!!ground.frontOnly} onChange={(frontOnly) => onChange(onGround({ frontOnly }))} />}
            </Section>
        </>
    );
}

/** Another drawing, with its colours: the letters that had one of the old
 *  ones take the one of the new in the same place. */
const takeArt = (art: Art | null) => (old: Cover) => {
    if ((art?.id ?? "") === old.ground.art) return old;
    const colors = [...(art?.palettes[0] ?? PLAIN[0])];
    const next = recolor(old, colors);
    return { ...next, ground: { ...next.ground, art: art?.id ?? "", scale: 1 } };
};

function ArtButton({ art, chosen, onChoose }: { art: Art; chosen: boolean; onChoose: () => void }) {
    const url = useArtThumb(art.id, null);
    return (
        <button type="button" aria-pressed={chosen} title={t(art.name)} aria-label={t(art.name)} onClick={onChoose}>
            {url && <img src={url} alt="" draggable={false} />}
        </button>
    );
}
