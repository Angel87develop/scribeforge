/// One page of the book, drawn as the PDF would print it. Its paragraphs can
/// be picked to go to them in the text.

import { memo, useId } from "react";
import type { BookPages, BookPart, BookShape } from "../../../shared/ipc";
import { t } from "../../../shared/i18n";
import type { TextPlace } from "../../Editor/textPlace";

interface Props {
    book: BookPages;
    page: number;
    /** The paragraph being written, when it is on this page. */
    writing?: BookPart | null;
    /** A paragraph was picked. Without it the page is only looked at. */
    onPick?: (place: TextPlace) => void;
}

export const BookPage = memo(function BookPage({ book, page, writing, onPick }: Props) {
    const { width, height, fonts, pages } = book;
    const { lines, shapes, parts } = pages[page];

    const pick = (e: React.MouseEvent<SVGRectElement>, part: BookPart) => {
        const box = e.currentTarget.getBoundingClientRect();
        const down = Math.min(Math.max((e.clientY - box.top) / box.height, 0), 1);
        onPick?.({ doc: part.doc, block: part.block ?? 0, at: part.from + (part.to - part.from) * down });
    };
    return (
        <svg className="bk-paper" viewBox={`0 0 ${width} ${height}`} aria-hidden={!onPick}>
            {writing && <rect className="bk-writing" x={0} y={writing.top} width={4} height={writing.height} />}
            {shapes?.map((shape, i) => <Shape key={i} shape={shape} />)}
            {lines.map((line, i) => (
                <text key={i} x={line.x} y={line.y} fontSize={line.size} wordSpacing={line.spread}>
                    {line.runs.map(([font, text], j) => {
                        const { family, bold, italic } = fonts[font];
                        return (
                            <tspan key={j} fontFamily={`"${family}"`} fontWeight={bold ? 700 : undefined} fontStyle={italic ? "italic" : undefined}>
                                {text}
                            </tspan>
                        );
                    })}
                </text>
            ))}
            {onPick &&
                parts.map((part, i) => (
                    <rect key={i} className="bk-part" x={14} y={part.top} width={width - 28} height={part.height} rx={2} onClick={(e) => pick(e, part)}>
                        <title>{t("Go to this paragraph in the text")}</title>
                    </rect>
                ))}
        </svg>
    );
});

function Shape({ shape }: { shape: BookShape }) {
    const id = useId();
    const ink = `color-mix(in srgb, var(--bk-paper) ${shape.grey * 100}%, var(--bk-ink))`;
    const drawn = (
        <path
            d={shape.path}
            fill={shape.line === undefined ? ink : "none"}
            fillRule={shape.even_odd ? "evenodd" : undefined}
            stroke={shape.line === undefined ? undefined : ink}
            strokeWidth={shape.line}
            strokeLinecap={shape.round ? "round" : undefined}
            strokeLinejoin={shape.round ? "round" : undefined}
            clipPath={shape.clip ? `url(#${id})` : undefined}
        />
    );
    if (!shape.clip) return drawn;
    return (
        <>
            <clipPath id={id}>
                <path d={shape.clip} />
            </clipPath>
            {drawn}
        </>
    );
}
