/// The catalogue of stamps and how they are put on the map.

import { useMemo, useState } from "react";
import { api } from "../../../../shared/ipc";
import { t } from "../../../../shared/i18n";
import { IconClose, IconPlus, IconSearch } from "../../../../shared/ui/Icons";
import { ownAsset, ownStamp } from "../../engine/scene/things";
import { GROUPS, STAMPS, stampOf } from "../../engine/stamps";
import { useEditor } from "../../hooks/useEditor";
import { pickPictures, readPicture, toBitmap } from "../../lib/assets";
import type { MapEditor } from "../../editor/MapEditor";
import { Colors, Hint, percent, Section, Segment, Slider, Toggle } from "../controls";
import { StampImage } from "../StampImage";

const OWN = "own";
const plain = (text: string) => text.toLocaleLowerCase().normalize("NFD").replace(/\p{M}/gu, "");

/** Keeps pictures of the user with the map, ready to be stamped. */
export async function addOwn(editor: MapEditor, files: File[]): Promise<string[]> {
    const made: string[] = [];
    for (const file of files) {
        const { url } = await readPicture(file, 2048);
        const asset = await api.addTextImage(url);
        editor.pictures.set(asset, await toBitmap(url));
        editor.change((map) => ({ ...map, own: [...map.own, { asset, name: file.name.replace(/\.[^.]+$/, "") }] }));
        made.push(ownStamp(asset));
    }
    return made;
}

export function StampOptions({ onError }: { onError: (message: string) => void }) {
    const editor = useEditor();
    const { chosen, group, way, scale, vary, flip, turn, color, spread, density, careful } = editor.settings.stamps;
    const set = (patch: Partial<typeof editor.settings.stamps>) => editor.set("stamps", patch);
    const [search, setSearch] = useState("");
    const { own } = editor.map;

    const names = useMemo(() => new Map(STAMPS.map((s) => [s.id, plain(`${t(s.name)} ${s.name}`)])), []);
    const wanted = plain(search.trim());
    const shown = wanted ? STAMPS.filter((s) => names.get(s.id)!.includes(wanted)).map((s) => s.id) : group === OWN ? own.map((o) => ownStamp(o.asset)) : STAMPS.filter((s) => s.group === group).map((s) => s.id);
    const nameOf = (id: string) => {
        const stamp = stampOf(id);
        return stamp ? t(stamp.name) : (own.find((o) => o.asset === ownAsset(id))?.name ?? "");
    };

    const pick = (id: string, more: boolean) => {
        if (!more) return set({ chosen: [id] });
        const next = chosen.includes(id) ? chosen.filter((x) => x !== id) : [...chosen, id];
        if (next.length) set({ chosen: next });
    };
    const addPictures = async () => {
        try {
            const made = await addOwn(editor, await pickPictures(true));
            if (made.length) set({ chosen: [made[made.length - 1]], group: OWN });
        } catch {
            onError(t("The picture could not be read."));
        }
    };
    const removeOwn = (asset: string) => {
        const stamp = ownStamp(asset);
        editor.change((map) => ({ ...map, own: map.own.filter((o) => o.asset !== asset), things: map.things.filter((x) => x.stamp !== stamp) }));
        if (chosen.includes(stamp)) set({ chosen: ["mountain"] });
    };

    return (
        <>
            <Section>
                <div className="wm-search">
                    <IconSearch size={13} />
                    <input type="search" value={search} placeholder={t("Search stamps")} aria-label={t("Search stamps")} onChange={(e) => setSearch(e.target.value)} />
                </div>
                {!wanted && (
                    <div className="wm-groups" role="tablist">
                        {[...GROUPS, { id: OWN, name: "My pictures" }].map(({ id, name }) => (
                            <button key={id} type="button" role="tab" aria-selected={group === id} onClick={() => set({ group: id })}>
                                {t(name)}
                            </button>
                        ))}
                    </div>
                )}
                <div className="wm-stamps" role="listbox" aria-multiselectable="true" aria-label={t("Stamps")}>
                    {shown.map((id) => (
                        <button key={id} type="button" role="option" aria-selected={chosen.includes(id)} title={nameOf(id)} onClick={(e) => pick(id, e.ctrlKey || e.shiftKey || e.metaKey)}>
                            <StampImage key={`${id}${editor.pictures.has(ownAsset(id) ?? "")}`} stamp={id} theme={editor.theme} pictures={editor.pictures} width={58} height={50} color={chosen.includes(id) ? color : null} />
                            {ownAsset(id) && (
                                <i role="button" title={t("Remove from the map")} onClick={(e) => (e.stopPropagation(), removeOwn(ownAsset(id)!))}>
                                    <IconClose size={9} />
                                </i>
                            )}
                        </button>
                    ))}
                    {group === OWN && !wanted && (
                        <button type="button" className="add" title={t("Add pictures…")} onClick={() => void addPictures()}>
                            <IconPlus size={18} />
                        </button>
                    )}
                    {wanted && !shown.length && <p>{t("Nothing with that name.")}</p>}
                </div>
            </Section>
            <Section>
                <Segment
                    label={t("How they are put")}
                    value={way}
                    options={[
                        { id: "one", name: t("One by one") },
                        { id: "many", name: t("With a brush") },
                    ]}
                    onChange={(value) => set({ way: value })}
                />
                <Slider label={t("Size")} value={scale} min={0.2} max={4} step={0.01} curve show={percent} onChange={(value) => set({ scale: value })} />
                {way === "many" && (
                    <>
                        <Slider label={t("Width of the brush")} value={spread} min={60} max={1600} curve onChange={(value) => set({ spread: value })} />
                        <Slider label={t("Density")} value={density} min={0} max={1} step={0.01} show={percent} onChange={(value) => set({ density: value })} />
                    </>
                )}
                <Slider label={t("Variety of sizes")} value={vary} min={0} max={1} step={0.01} show={percent} onChange={(value) => set({ vary: value })} />
                {way === "one" && <Slider label={t("Turn")} value={turn} min={-180} max={180} show={(v) => `${v}°`} onChange={(value) => set({ turn: value })} />}
                <Colors label={t("Colour")} value={color} onChange={(value) => set({ color: value })} />
                <Toggle label={t("Mirror some of them")} value={flip} onChange={(value) => set({ flip: value })} />
                {way === "many" && <Toggle label={t("Keep land and water apart")} value={careful} onChange={(value) => set({ careful: value })} />}
            </Section>
            <Hint>{way === "one" ? t("Ctrl and a click add more stamps to the mix. Tab shows another shape.") : t("Ctrl and a click add more stamps to the mix.")}</Hint>
        </>
    );
}
