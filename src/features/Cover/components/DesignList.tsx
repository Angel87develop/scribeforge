/// The designs to start from, each one with the title of the book on it.

import { t } from "../../../shared/i18n";
import type { Design, PageSize } from "../lib/applyDesign";
import { DESIGNS } from "../lib/designs";
import type { BookNames } from "../lib/model";
import { useDesignThumb } from "../lib/thumbs";

interface CardProps {
    design: Design;
    page: PageSize;
    names: BookNames;
    fonts: readonly string[];
    chosen: boolean;
    onChoose: () => void;
}

function Card({ design, page, names, fonts, chosen, onChoose }: CardProps) {
    const url = useDesignThumb(design, page, names, fonts);
    return (
        <button type="button" className="cv-design" aria-pressed={chosen} onClick={onChoose}>
            <span style={{ aspectRatio: `${page.width} / ${page.height}` }}>{url && <img src={url} alt="" draggable={false} />}</span>
            <small>{t(design.name)}</small>
        </button>
    );
}

interface Props {
    page: PageSize;
    names: BookNames;
    fonts: readonly string[];
    value?: string;
    onChoose: (design: Design) => void;
}

export function DesignList({ value, onChoose, ...rest }: Props) {
    return (
        <div className="cv-designs">
            {DESIGNS.map((design) => (
                <Card key={design.id} design={design} {...rest} chosen={design.id === value} onChoose={() => onChoose(design)} />
            ))}
        </div>
    );
}
