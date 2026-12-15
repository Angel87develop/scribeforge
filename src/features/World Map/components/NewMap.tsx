/// Begins a map: an empty sheet, a world made by chance or a picture of the
/// user. What will be made is seen while it is chosen.

import { useEffect, useRef, useState } from "react";
import { api } from "../../../shared/ipc";
import { t } from "../../../shared/i18n";
import { IconArrowRight, IconImage } from "../../../shared/ui/Icons";
import { bucketLand } from "../engine/ground/brushes";
import { generate, type Shape, type Wishes } from "../engine/generate";
import { Ground } from "../engine/ground/raster";
import { themeOf } from "../engine/themes";
import { pickPictures, readPicture, toBitmap } from "../lib/assets";
import type { WorldMap } from "../lib/model";
import { convert, roundLength, systemOf, unitIn, withCell, type System } from "../lib/distance";
import { blankMap, SHEETS } from "../lib/open";
import { drawWholeMap } from "../lib/picture";
import { Field, percent, Section, Segment, Slider, Toggle } from "./controls";
import { IconDice } from "./icons";
import { ThemePicker } from "./MapPanel";
import { Length, SystemChoice } from "./Scale";
import { useStory } from "./story";

type Start = "chance" | "sea" | "land" | "picture";

/** English; translated when shown. */
const STARTS: { id: Start; name: string; about: string }[] = [
    { id: "chance", name: "By chance", about: "A whole world with its mountains, rivers and towns, to change as you like." },
    { id: "sea", name: "Open sea", about: "An empty sea to raise your land from." },
    { id: "land", name: "All land", about: "A plain without coasts, for a region or a city." },
    { id: "picture", name: "A picture", about: "A map you already have, to use as it is or to trace over." },
];
const SHAPES: { id: Shape; name: string }[] = [
    { id: "continent", name: "Continent" },
    { id: "two", name: "Two lands" },
    { id: "islands", name: "Islands" },
    { id: "coast", name: "Coast" },
    { id: "inland", name: "Inland" },
];

const PREVIEW = 1100;
const dice = () => 1 + Math.floor(Math.random() * 99999);

interface Picture {
    url: string;
    bitmap: ImageBitmap;
    width: number;
    height: number;
}

interface Props {
    onMade: (map: WorldMap, ground: Ground) => void;
    onCancel: () => void;
    onError: (message: string) => void;
}

/** How wide a world is at first, and the inside of a place. */
const SIZES: Record<System, { world: number; town: number; unit: string }> = {
    metric: { world: 1500, town: 2, unit: "km" },
    imperial: { world: 900, town: 1, unit: "mi" },
};
/** The system of the last map that was made. */
const LAST_SYSTEM = "wm-system";
const lastSystem = (): System => (localStorage.getItem(LAST_SYSTEM) === "imperial" ? "imperial" : "metric");

export function NewMap({ onMade, onCancel, onError }: Props) {
    const { places } = useStory();
    const [start, setStart] = useState<Start>("chance");
    const [name, setName] = useState("");
    const [sheet, setSheet] = useState<(typeof SHEETS)[number]["id"]>("wide");
    const [style, setStyle] = useState("painted");
    const [across, setAcross] = useState(() => SIZES[lastSystem()].world);
    const [unit, setUnit] = useState(() => SIZES[lastSystem()].unit);
    const [place, setPlace] = useState("");
    const [wishes, setWishes] = useState<Wishes>(() => ({ seed: dice(), shape: "continent", land: 0.42, mountains: 0.5, heat: 0.5, rain: 0.5, towns: true }));
    const [picture, setPicture] = useState<Picture | null>(null);
    const [alone, setAlone] = useState(true);
    const [busy, setBusy] = useState(true);
    const canvas = useRef<HTMLCanvasElement>(null);
    const made = useRef<{ map: WorldMap; ground: Ground } | null>(null);
    const wish = (patch: Partial<Wishes>) => setWishes((old) => ({ ...old, ...patch }));

    // The ground and what is on it.
    useEffect(() => {
        setBusy(true);
        const timer = window.setTimeout(() => {
            const of = SHEETS.find((s) => s.id === sheet)!;
            const k = picture ? 4600 / Math.max(picture.width, picture.height) : 1;
            const size = start === "picture" && picture ? { width: Math.round(picture.width * k), height: Math.round(picture.height * k) } : { width: of.width, height: of.height };
            const ground = new Ground(size.width, size.height);
            const map = blankMap({ name: "", place: null, ...size, across, unit, style });
            if (start === "chance") Object.assign(map, generate(ground, wishes));
            if (start === "land") bucketLand(ground, [10, 10], true);
            if (start === "picture" && picture) map.backdrop = { asset: "new", opacity: alone ? 1 : 0.55, alone };
            made.current = { map, ground };
            draw();
            setBusy(false);
        }, 180);
        return () => window.clearTimeout(timer);
    }, [start, sheet, wishes, picture, alone]); // eslint-disable-line react-hooks/exhaustive-deps

    // The style only changes how it is drawn.
    const draw = () => {
        const el = canvas.current;
        if (!el || !made.current) return;
        const { map, ground } = made.current;
        map.look = { ...map.look, style, torn: style === "parchment" };
        map.across = across;
        map.unit = unit;
        if (across > 0) map.look = withCell(map, roundLength(across / 20));
        const pictures = new Map(picture ? [["new", picture.bitmap]] : []);
        const drawn = drawWholeMap(map, ground, { theme: themeOf(style), pictures, places: new Map(), language: document.documentElement.lang || "en" }, map.height > map.width ? (PREVIEW * map.width) / map.height : PREVIEW);
        el.width = drawn.width;
        el.height = drawn.height;
        el.getContext("2d")!.drawImage(drawn, 0, 0);
    };
    useEffect(draw, [style, across, unit]); // eslint-disable-line react-hooks/exhaustive-deps

    const choose = async () => {
        const [file] = await pickPictures(false);
        if (!file) return;
        try {
            const read = await readPicture(file, 6000);
            setPicture({ ...read, bitmap: await toBitmap(read.url) });
            if (!name) setName(file.name.replace(/\.[^.]+$/, ""));
        } catch {
            onError(t("The picture could not be read."));
        }
    };

    const create = async () => {
        if (!made.current) return;
        const { map, ground } = made.current;
        try {
            if (map.backdrop && picture) map.backdrop = { ...map.backdrop, asset: await api.addTextImage(picture.url) };
            const system = systemOf(unit);
            if (system) localStorage.setItem(LAST_SYSTEM, system);
            onMade({ ...map, name: name.trim() || inside || t("My world"), place: place || null }, ground);
        } catch (e) {
            onError(String(e));
        }
    };
    const inside = places.find((p) => p.id === place)?.name;
    const isInside = (id: string) => {
        setPlace(id);
        // What has not been touched takes a size that fits.
        const usual = SIZES[systemOf(unit) ?? "metric"];
        if (unit !== usual.unit) return;
        if (across === usual.world && id) setAcross(usual.town);
        if (across === usual.town && !id) setAcross(usual.world);
    };
    const toSystem = (system: System) => {
        const [from, to] = [SIZES[systemOf(unit) ?? "metric"], SIZES[system]];
        // The usual sizes go on being round numbers.
        if (unit === from.unit && (across === from.world || across === from.town)) {
            setAcross(across === from.world ? to.world : to.town);
            setUnit(to.unit);
            return;
        }
        toUnit(unitIn(system, unit));
    };
    const toUnit = (next: string) => {
        setAcross((old) => convert(old, unit, next) ?? old);
        setUnit(next);
    };
    const ready = !busy && (start !== "picture" || picture !== null);

    return (
        <div className="wm-new">
            <aside className="wm-new-form">
                <h1>{t("New map")}</h1>
                <Field label={t("Name")}>
                    <input type="text" value={name} autoFocus placeholder={inside || t("My world")} onChange={(e) => setName(e.target.value)} />
                </Field>
                <div className="wm-starts" role="radiogroup" aria-label={t("Start from")}>
                    {STARTS.map((s) => (
                        <button key={s.id} type="button" role="radio" aria-checked={s.id === start} onClick={() => (setStart(s.id), s.id === "picture" && !picture && void choose())}>
                            <b>{t(s.name)}</b>
                            <small>{t(s.about)}</small>
                        </button>
                    ))}
                </div>
                {start === "chance" && (
                    <Section title={t("The world")}>
                        <Segment label={t("Shape")} value={wishes.shape} options={SHAPES.map((s) => ({ id: s.id, name: t(s.name) }))} onChange={(shape) => wish({ shape })} />
                        <Slider label={t("Land")} value={wishes.land} min={0.1} max={0.9} step={0.01} show={percent} onChange={(land) => wish({ land })} />
                        <Slider label={t("Mountains")} value={wishes.mountains} min={0} max={1} step={0.01} show={percent} onChange={(mountains) => wish({ mountains })} />
                        <Slider label={t("Warmth")} value={wishes.heat} min={0} max={1} step={0.01} show={percent} onChange={(heat) => wish({ heat })} />
                        <Slider label={t("Rain")} value={wishes.rain} min={0} max={1} step={0.01} show={percent} onChange={(rain) => wish({ rain })} />
                        <Toggle label={t("With towns and roads")} value={wishes.towns} onChange={(towns) => wish({ towns })} />
                    </Section>
                )}
                {start === "picture" && (
                    <Section title={t("The picture")}>
                        <button type="button" className="wm-wide" onClick={() => void choose()}>
                            <IconImage size={15} /> {picture ? t("Choose another…") : t("Choose a picture…")}
                        </button>
                        <Segment
                            label={t("What it is for")}
                            value={alone ? "alone" : "trace"}
                            options={[
                                { id: "alone", name: t("Use it as it is") },
                                { id: "trace", name: t("Trace over it") },
                            ]}
                            onChange={(value) => setAlone(value === "alone")}
                        />
                    </Section>
                )}
                <Section title={t("The sheet")}>
                    {start !== "picture" && <Segment label={t("Shape of the sheet")} value={sheet} options={SHEETS.map((s) => ({ id: s.id, name: t(s.name) }))} onChange={setSheet} />}
                    <SystemChoice unit={unit} onChange={toSystem} />
                    <Length label={t("The map is, across")} value={across} unit={unit} onValue={setAcross} onUnit={toUnit} />
                    {places.length > 0 && (
                        <Field label={t("It is the inside of")}>
                            <select value={place} onChange={(e) => isInside(e.target.value)}>
                                <option value="">{t("Nothing: it is a map on its own")}</option>
                                {places.map((p) => (
                                    <option key={p.id} value={p.id}>
                                        {p.name}
                                    </option>
                                ))}
                            </select>
                        </Field>
                    )}
                </Section>
                <Section title={t("Style")}>
                    <ThemePicker value={style} onChange={setStyle} />
                </Section>
                <footer>
                    <button type="button" onClick={onCancel}>
                        {t("Cancel")}
                    </button>
                    <button type="button" className="primary" disabled={!ready} onClick={() => void create()}>
                        {t("Create map")} <IconArrowRight size={14} />
                    </button>
                </footer>
            </aside>
            <div className={`wm-new-sheet${busy ? " busy" : ""}`}>
                <canvas ref={canvas} />
                {start === "chance" && (
                    <button type="button" className="rm-float wm-another" onClick={() => wish({ seed: dice() })}>
                        <IconDice size={17} /> {t("Another world")}
                    </button>
                )}
            </div>
        </div>
    );
}
