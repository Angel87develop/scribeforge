/// Every sheet of the open project and its types, shared through React context
/// by the gallery, the maps, the binder's menus and the form over the text.
///
/// They are read again when anything in the binder changes.

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { api, type AnyMap, type DocumentMetaDto, type SheetDto, type SheetsDto, type SheetType, type UpdateSheetLookArgs } from "../../shared/ipc";
import { t, useLanguage } from "../../shared/i18n";
import { kindsOf, noKind, type SheetKindInfo } from "./lib/kinds";
import { sheetFolder } from "./sheetFolder";
import { createSheet } from "./sheetTemplates";

interface SheetsValue {
    /** Outside the Trash, oldest first; null until loaded. */
    sheets: SheetDto[] | null;
    types: SheetType[];
    /** Characters, places and the types of the user, in that order. */
    kinds: SheetKindInfo[];
    /** The one of a sheet; never missing. */
    kindOf: (id: string) => SheetKindInfo;
    /** The id of the new sheet, or null. */
    create: (kind: string, name: string) => Promise<string | null>;
    /** The rest are true when the change was stored. */
    saveType: (type: SheetType, renamed: [string, string][], removed: string[]) => Promise<boolean>;
    deleteType: (id: string) => Promise<boolean>;
    updateLook: (args: UpdateSheetLookArgs) => Promise<boolean>;
    setField: (id: string, label: string, value: string) => Promise<boolean>;
    /** Read them again, after a change made elsewhere. */
    reload: () => Promise<void>;
    openMap: (about: AnyMap, focus?: string) => void;
}

const nothing = async () => false;
const SheetsContext = createContext<SheetsValue>({
    sheets: null,
    types: [],
    kinds: [],
    kindOf: noKind,
    create: async () => null,
    saveType: nothing,
    deleteType: nothing,
    updateLook: nothing,
    setField: nothing,
    reload: async () => undefined,
    openMap: () => undefined,
});

interface Props {
    children: React.ReactNode;
    binder: DocumentMetaDto[];
    onRefresh: () => Promise<void>;
    onError: (msg: string) => void;
    onOpenMap: (about: AnyMap, focus?: string) => void;
}

const NONE: SheetType[] = [];

export function SheetsProvider({ children, binder, onRefresh, onError, onOpenMap }: Props) {
    const [data, setData] = useState<SheetsDto | null>(null);
    const language = useLanguage();
    /** Counts requests, so a slow answer never replaces a newer one. */
    const request = useRef(0);

    const take = useCallback((now: SheetsDto) => {
        request.current++;
        setData(now);
    }, []);

    const reload = useCallback(async () => {
        const mine = ++request.current;
        try {
            const now = await api.getSheets();
            if (mine === request.current) take(now);
        } catch (e) {
            onError(String(e));
        }
    }, [take, onError]);

    useEffect(() => {
        if (binder.length) void reload();
    }, [binder, reload]);

    /** A change whose answer is all the sheets. */
    const store = useCallback(
        async (change: Promise<SheetsDto>) => {
            try {
                take(await change);
                await onRefresh();
                return true;
            } catch (e) {
                onError(String(e));
                return false;
            }
        },
        [take, onRefresh, onError],
    );

    const types = data?.types ?? NONE;
    const kinds = useMemo(() => kindsOf(types), [types, language]); // eslint-disable-line react-hooks/exhaustive-deps
    const kindOf = useCallback((id: string) => kinds.find((k) => k.id === id) ?? noKind(), [kinds]);

    const create = useCallback(
        async (kind: string, name: string) => {
            const clean = name.trim().replace(/\s+/g, " ");
            if (!clean) return null;
            if (data?.sheets.some((s) => s.kind === kind && s.name.toLowerCase() === clean.toLowerCase())) {
                onError(t("There is already a sheet called “{name}”.", { name: clean }));
                return null;
            }
            try {
                const info = kindOf(kind);
                const id = await createSheet(binder, await sheetFolder(binder, info), info, clean);
                await onRefresh();
                return id;
            } catch (e) {
                onError(String(e));
                return null;
            }
        },
        [binder, data, kindOf, onRefresh, onError],
    );

    const value = useMemo<SheetsValue>(
        () => ({
            sheets: data?.sheets ?? null,
            types,
            kinds,
            kindOf,
            create,
            saveType: (type, renamed, removed) => store(api.saveSheetType(type, renamed, removed)),
            deleteType: (id) => store(api.deleteSheetType(id)),
            updateLook: (args) => store(api.updateSheetLook(args)),
            setField: (id, label, v) => store(api.setSheetField(id, label, v)),
            reload,
            openMap: onOpenMap,
        }),
        [data, types, kinds, kindOf, create, store, reload, onOpenMap],
    );
    return <SheetsContext.Provider value={value}>{children}</SheetsContext.Provider>;
}

export const useSheets = (): SheetsValue => useContext(SheetsContext);
