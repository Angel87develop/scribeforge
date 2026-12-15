/// The places of the open project, for the map of places. They are read again
/// when anything in the binder changes.

import { useCallback, useEffect, useRef, useState } from "react";
import { api, type DocumentMetaDto, type PlaceDto, type UpdatePlaceArgs } from "../../../shared/ipc";
import { t } from "../../../shared/i18n";
import { sheetFolder } from "../../Sheets/sheetFolder";
import { currentKind } from "../../Sheets/lib/kinds";
import { createSheet } from "../../Sheets/sheetTemplates";

interface Options {
    binder: DocumentMetaDto[];
    onRefresh: () => Promise<void>;
    onError: (msg: string) => void;
}

export function usePlaces({ binder, onRefresh, onError }: Options) {
    /** Oldest first; null until loaded. */
    const [places, setPlaces] = useState<PlaceDto[] | null>(null);
    /** Counts requests, so a slow answer never replaces a newer one. */
    const request = useRef(0);

    const take = useCallback((list: PlaceDto[]) => {
        request.current++;
        setPlaces(list);
    }, []);

    useEffect(() => {
        const mine = ++request.current;
        api.listPlaces()
            .then((list) => mine === request.current && take(list))
            .catch((e) => onError(String(e)));
    }, [binder, take, onError]);

    /** True when the place was added. */
    const add = async (name: string) => {
        const clean = name.trim().replace(/\s+/g, " ");
        if (!clean) return false;
        if (places?.some((p) => p.name.toLowerCase() === clean.toLowerCase())) {
            onError(t("There is already a place called “{name}”.", { name: clean }));
            return false;
        }
        try {
            const sort = await currentKind("place");
            await createSheet(binder, await sheetFolder(binder, sort), sort, clean);
            await onRefresh();
            return true;
        } catch (e) {
            onError(String(e));
            return false;
        }
    };

    /** True when the change was stored. */
    const update = async (args: UpdatePlaceArgs) => {
        try {
            take(await api.updatePlace(args));
            await onRefresh();
            return true;
        } catch (e) {
            onError(String(e));
            return false;
        }
    };

    return { places, add, update };
}
