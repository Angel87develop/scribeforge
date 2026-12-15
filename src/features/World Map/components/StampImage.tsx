/// A stamp drawn small, in the style of the open map.

import { memo, useLayoutEffect, useRef } from "react";
import { boxOf, drawThing, type Pictures } from "../engine/scene/things";
import { Sprites } from "../engine/sprites";
import type { Theme } from "../engine/themes";

const sprites = new Sprites();

interface Props {
    stamp: string;
    theme: Theme;
    pictures: Pictures;
    width: number;
    height: number;
    color?: string | null;
}

export const StampImage = memo(function StampImage({ stamp, theme, pictures, width, height, color = null }: Props) {
    const canvas = useRef<HTMLCanvasElement>(null);
    useLayoutEffect(() => {
        const el = canvas.current!;
        const dpr = window.devicePixelRatio || 1;
        el.width = width * dpr;
        el.height = height * dpr;
        const c = el.getContext("2d")!;
        const thing = { stamp, variant: 1, x: 0, y: 0, size: 100, turn: 0, flip: false, color, opacity: 1 };
        const box = boxOf(thing, pictures);
        const k = Math.min(((width - 4) * dpr) / box.w, ((height - 4) * dpr) / box.h);
        c.translate(el.width / 2, el.height / 2);
        c.scale(k, k);
        c.translate(-box.cx, -box.cy);
        drawThing(c, thing, theme, sprites, pictures, 1 / k);
    }, [stamp, theme, pictures, width, height, color]);
    return <canvas ref={canvas} style={{ width, height }} aria-hidden="true" />;
});
