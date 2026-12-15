/// The dialog to change the name, the colour or the picture of any sheet: the
/// one of the characters, the one of the places, or the one of the rest.

import type { DocumentMetaDto, SheetDto } from "../../../shared/ipc";
import { t } from "../../../shared/i18n";
import { useCharacters } from "../../Characters/characters";
import { CharacterDialog } from "../../Characters/components/CharacterDialog";
import { ProfileDialog } from "../../Characters/components/ProfileDialog";
import { PlaceDialog } from "../../Places/components/PlaceDialog";
import { usePlaces } from "../../Places/hooks/usePlaces";
import { useSheets } from "../sheets";
import { Emblem } from "./Emblem";

interface Props {
    sheet: SheetDto;
    binder: DocumentMetaDto[];
    onRefresh: () => Promise<void>;
    onOpenSheet: () => void;
    onClose: () => void;
    onError: (msg: string) => void;
}

export function SheetDialog(props: Props) {
    const { sheet, onOpenSheet, onClose, onError } = props;
    const { characters } = useCharacters();
    const { kindOf, updateLook } = useSheets();
    if (sheet.kind === "character") {
        const character = characters?.find((c) => c.id === sheet.id);
        return character ? <CharacterDialog character={character} onOpenSheet={onOpenSheet} onClose={onClose} onError={onError} /> : null;
    }
    if (sheet.kind === "place") return <OnePlace {...props} />;
    const kind = kindOf(sheet.kind);
    return (
        <ProfileDialog
            title={t("Edit sheet")}
            id={sheet.id}
            name={sheet.name}
            color={sheet.color || kind.color}
            portrait={sheet.picture}
            emblem={<Emblem id={kind.icon} size={76} />}
            onSave={updateLook}
            onOpenSheet={onOpenSheet}
            onClose={onClose}
            onError={onError}
        >
            {null}
        </ProfileDialog>
    );
}

function OnePlace({ sheet, binder, onRefresh, ...rest }: Props) {
    const { places, update } = usePlaces({ binder, onRefresh, onError: rest.onError });
    const place = places?.find((p) => p.id === sheet.id);
    return place ? <PlaceDialog place={place} onUpdate={update} {...rest} /> : null;
}
