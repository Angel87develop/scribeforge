/// Edit a character: name, other names, colour and portrait.

import { useState } from "react";
import type { CharacterDto } from "../../../shared/ipc";
import { t } from "../../../shared/i18n";
import { useCharacters } from "../characters";
import { ProfileDialog } from "./ProfileDialog";

interface Props {
    character: CharacterDto;
    onOpenSheet: () => void;
    onClose: () => void;
    onError: (msg: string) => void;
}

export function CharacterDialog({ character, ...rest }: Props) {
    const { update } = useCharacters();
    const stored = character.aliases.join(", ");
    const [aliases, setAliases] = useState(stored);
    return (
        <ProfileDialog
            {...rest}
            title={t("Edit character")}
            id={character.id}
            name={character.name}
            color={character.color}
            portrait={character.portrait}
            sample
            onSave={(change) => update(aliases === stored ? change : { ...change, aliases: aliases.split(",") })}
        >
            <label className="form-field">
                <span className="form-field-label">{t("Also called")}</span>
                <input
                    type="text"
                    value={aliases}
                    placeholder={t("Nickname, surname… separated by commas")}
                    onChange={(e) => setAliases(e.target.value)}
                />
                <span className="character-hint">{t("These names are marked and counted as this character too.")}</span>
            </label>
        </ProfileDialog>
    );
}
