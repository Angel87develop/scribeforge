/// What part of a picture is seen, and with which colours.

import { t } from "../../../shared/i18n";
import { percent, Segment, Slider } from "../../World Map/components/controls";
import type { CoverPicture } from "../lib/model";

interface Props {
    picture: CoverPicture;
    onChange: (patch: Partial<CoverPicture>) => void;
}

const side = (v: number) => (Math.abs(v) < 0.01 ? "0" : `${v > 0 ? "+" : "−"}${Math.round(Math.abs(v) * 100)}`);

export function PictureFields({ picture, onChange }: Props) {
    return (
        <>
            <Slider label={t("Closer")} value={picture.zoom} min={1} max={5} step={0.01} curve show={percent} onChange={(zoom) => onChange({ zoom })} />
            <Slider label={t("Sideways")} value={picture.dx} min={-1} max={1} step={0.01} show={side} onChange={(dx) => onChange({ dx })} />
            <Slider label={t("Up and down")} value={picture.dy} min={-1} max={1} step={0.01} show={side} onChange={(dy) => onChange({ dy })} />
            <Segment
                label={t("Colours")}
                value={picture.tone || "own"}
                options={[
                    { id: "own", name: t("Its colours") },
                    { id: "gray", name: t("Grey") },
                    { id: "two", name: t("Two inks") },
                ]}
                onChange={(tone) => onChange({ tone: tone === "own" ? "" : (tone as "gray" | "two") })}
            />
            <Slider label={t("Colour over it")} value={picture.shade ?? 0} min={0} max={0.9} step={0.01} show={percent} onChange={(shade) => onChange({ shade })} />
        </>
    );
}
