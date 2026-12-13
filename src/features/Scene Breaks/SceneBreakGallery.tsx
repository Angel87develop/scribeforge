/// Every scene break design, to choose one. Fills the box it is placed in.

import { useLayoutEffect, useRef, useState } from "react";
import { t } from "../../shared/i18n";
import { artwork } from "../../shared/ui/artwork";
import { DESIGNS, findDesign, GROUPS, storedId, type Design } from "./designs";
import "./scene-breaks.css";

interface ArtProps {
    design: Design;
}

/** A design drawn at the size of the text around it. */
export function SceneBreakArt({ design }: ArtProps) {
    return <span className="scene-break-art" dangerouslySetInnerHTML={{ __html: artwork(design) }} />;
}

interface Props {
    /** Id of the design in use. */
    value: string;
    /** Receives the id as documents store it. */
    onChoose: (design: string) => void;
    /** Below the designs: a hint, or what else can be done. */
    footer?: React.ReactNode;
}

export function SceneBreakGallery({ value, onChoose, footer }: Props) {
    const [group, setGroup] = useState<string | null>(null);
    const listRef = useRef<HTMLDivElement>(null);
    const current = findDesign(value);

    // Open where the design in use is.
    useLayoutEffect(() => {
        const list = listRef.current;
        const chosen = list?.querySelector<HTMLElement>("[aria-pressed=true]");
        if (list && chosen) list.scrollTop = chosen.offsetTop - (list.clientHeight - chosen.offsetHeight) / 2;
    }, []);

    function show(id: string | null) {
        setGroup(id);
        if (listRef.current) listRef.current.scrollTop = 0;
    }

    return (
        // The editor keeps its selection while a design is chosen.
        <div className="scene-gallery" onMouseDown={(e) => e.preventDefault()}>
            <div className="scene-gallery-groups">
                <button className={group === null ? "active" : ""} onClick={() => show(null)}>
                    {t("All")}
                </button>
                {GROUPS.map((g) => (
                    <button key={g.id} className={group === g.id ? "active" : ""} onClick={() => show(g.id)}>
                        {t(g.name)}
                    </button>
                ))}
            </div>
            <div className="scene-gallery-list" ref={listRef}>
                {GROUPS.filter((g) => group === null || g.id === group).map((g) => (
                    <section key={g.id}>
                        {group === null && <h3>{t(g.name)}</h3>}
                        <div className="scene-gallery-grid">
                            {DESIGNS.filter((d) => d.group === g.id).map((d) => (
                                <button key={d.id} aria-pressed={d === current} onClick={() => onChoose(storedId(d))}>
                                    <SceneBreakArt design={d} />
                                    <span className="scene-gallery-name">{t(d.name)}</span>
                                </button>
                            ))}
                        </div>
                    </section>
                ))}
            </div>
            {footer && <div className="scene-gallery-footer">{footer}</div>}
        </div>
    );
}
