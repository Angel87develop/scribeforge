/// The "Columns" menu: switch the optional columns on and off. The title is
/// always shown.

import { t } from "../../../shared/i18n";
import { COLUMNS, DEFAULT_COLUMNS, type ColumnId } from "../lib/outlinerColumns";

interface Props {
    columns: ColumnId[];
    onChange: (next: ColumnId[]) => void;
}

export function ColumnsMenu({ columns, onChange }: Props) {
    return (
        <div className="outliner-columns-menu">
            {COLUMNS.filter((c) => c.id !== "title").map((c) => (
                <label key={c.id} className="outliner-columns-item">
                    <input
                        type="checkbox"
                        checked={columns.includes(c.id)}
                        onChange={(e) =>
                            onChange(
                                e.target.checked
                                    ? COLUMNS.map((x) => x.id).filter((id) => columns.includes(id) || id === c.id)
                                    : columns.filter((id) => id !== c.id),
                            )
                        }
                    />
                    {t(c.label)}
                </label>
            ))}
            <div className="ctx-sep" />
            <button type="button" className="ctx-item" onClick={() => onChange(DEFAULT_COLUMNS)}>
                {t("Reset columns")}
            </button>
        </div>
    );
}
