/// What covers the whole workspace while it is open: the maps of the story,
/// the sheets, the family tree, the maps of the world, the book and its cover.

import { lazy, Suspense } from "react";
import type { AnyMap } from "../../../shared/ipc";
import type { TextPlace } from "../../Editor/textPlace";
import { PlaceMap } from "../../Places/PlaceMap";
import { RelationshipMap } from "../../Relationship Map/RelationshipMap";
import type { MapProps } from "../../Relationship Map/StoryMap";
import { SheetMap } from "../../Sheets/SheetMap";

/** Read when they are opened: they are a good part of the code. */
const WorldMaps = lazy(() => import("../../World Map/WorldMaps").then((m) => ({ default: m.WorldMaps })));
const Library = lazy(() => import("../../Sheets/Library").then((m) => ({ default: m.Library })));
const FamilyTree = lazy(() => import("../../Family Tree/FamilyTree").then((m) => ({ default: m.FamilyTree })));
const CoverEditor = lazy(() => import("../../Cover/CoverEditor").then((m) => ({ default: m.CoverEditor })));
const BookView = lazy(() => import("../../Book View/BookView").then((m) => ({ default: m.BookView })));

interface Props {
    map: AnyMap | undefined;
    mapProps: MapProps;
    onRefresh: () => Promise<void>;
    onOpenMap: (about: AnyMap, focus: string) => void;
    /** Null while it is closed. */
    book: {
        settled: () => Promise<void>;
        getPlace: () => TextPlace | null;
        onGo: (place: TextPlace) => void;
        onBeside: () => void;
        onCover: () => void;
        onClose: () => void;
    } | null;
    /** Null while it is closed. */
    cover: { settled: () => Promise<void>; onClose: () => void } | null;
}

export function Overlays({ map, mapProps, onRefresh, onOpenMap, book, cover }: Props) {
    const { project, binder, readOnly, reloadToken, error, onChanged, onSave, onError } = mapProps;
    return (
        <>
            {map === "characters" && <RelationshipMap {...mapProps} />}
            {map === "places" && <PlaceMap {...mapProps} onRefresh={onRefresh} />}
            {(map === "everything" || map?.startsWith("type:")) && (
                <SheetMap key={map} {...mapProps} type={map === "everything" ? null : map.slice("type:".length)} onRefresh={onRefresh} />
            )}
            <Suspense fallback={null}>
                {map === "library" && <Library {...mapProps} onRefresh={onRefresh} />}
                {map === "family" && <FamilyTree {...mapProps} onMap={(id) => onOpenMap("characters", id)} />}
                {map === "world" && <WorldMaps {...mapProps} onRefresh={onRefresh} />}
                {book && (
                    <BookView {...book} project={project} binder={binder} readOnly={readOnly} reloadToken={reloadToken} error={error} onChanged={onChanged} onSave={onSave} onError={onError} />
                )}
                {cover && <CoverEditor {...cover} project={project} readOnly={readOnly} reloadToken={reloadToken} error={error} onChanged={onChanged} onSave={onSave} onError={onError} />}
            </Suspense>
        </>
    );
}
