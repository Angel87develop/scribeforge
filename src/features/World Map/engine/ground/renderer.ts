/// Draws the ground with the graphics card.

import type { GroundKind, SeaMarks, Theme } from "../themes";
import { noisePixels, NOISE_SIZE } from "./noise";
import type { Ground, Rect } from "./raster";
import { FRAGMENT, VERTEX } from "./shader";

/** The part of the map that the canvas shows. */
export interface Window {
    x: number;
    y: number;
    /** Pixels of the canvas for each map unit. */
    scale: number;
}

export interface GroundLook {
    theme: Theme;
    seed: number;
    /** Detail that the coast gains when drawn: 0 for exactly as made. */
    rough: number;
    marks: SeaMarks | "auto";
    torn: boolean;
}

const KINDS: GroundKind[] = ["paint", "ink", "flat", "night"];
const MARKS: SeaMarks[] = ["none", "ripples", "strokes", "steps"];

const rgb = (hex: string) => {
    const n = parseInt(hex.slice(1), 16);
    return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};

export class GroundRenderer {
    private readonly gl: WebGL2RenderingContext;
    private readonly program: WebGLProgram;
    private readonly places = new Map<string, WebGLUniformLocation | null>();
    private readonly coast: WebGLTexture;
    private readonly paint: WebGLTexture[];
    private shown: Ground | null = null;

    /** `apart` is for a renderer that is not the one of the screen: it takes
     *  the ground whole each time it is told to `forget`, and leaves what has
     *  changed for the other one. */
    constructor(
        readonly canvas: HTMLCanvasElement,
        private readonly apart = false,
    ) {
        const gl = canvas.getContext("webgl2", { antialias: false, alpha: true, premultipliedAlpha: true });
        if (!gl) throw new Error("WebGL2 is not available");
        this.gl = gl;
        this.program = build(gl);
        gl.useProgram(this.program);
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
        const corner = gl.getAttribLocation(this.program, "corner");
        gl.enableVertexAttribArray(corner);
        gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
        gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
        this.coast = texture(gl, 0, gl.CLAMP_TO_EDGE);
        this.paint = [1, 2, 3].map((unit) => texture(gl, unit, gl.CLAMP_TO_EDGE));
        texture(gl, 4, gl.REPEAT);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, NOISE_SIZE, NOISE_SIZE, 0, gl.RGBA, gl.UNSIGNED_BYTE, noisePixels());
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        ["uCoast", "uPaint0", "uPaint1", "uPaint2", "uNoise"].forEach((name, unit) => gl.uniform1i(this.at(name), unit));
    }

    private at(name: string) {
        if (!this.places.has(name)) this.places.set(name, this.gl.getUniformLocation(this.program, name));
        return this.places.get(name)!;
    }

    private upload(ground: Ground) {
        const { gl } = this;
        const { w, h } = ground;
        if (this.shown !== ground) {
            gl.activeTexture(gl.TEXTURE0);
            gl.bindTexture(gl.TEXTURE_2D, this.coast);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, w, h, 0, gl.RED, gl.FLOAT, ground.coast);
            this.paint.forEach((tex, i) => {
                gl.activeTexture(gl.TEXTURE1 + i);
                gl.bindTexture(gl.TEXTURE_2D, tex);
                gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, ground.paint[i]);
            });
            this.shown = ground;
        } else if (!this.apart) {
            const { dirtyCoast, dirtyPaint } = ground;
            if (dirtyCoast) this.part(w, dirtyCoast, 0, this.coast, gl.RED, gl.FLOAT, ground.coast);
            if (dirtyPaint) this.paint.forEach((tex, i) => this.part(w, dirtyPaint, i + 1, tex, gl.RGBA, gl.UNSIGNED_BYTE, ground.paint[i]));
        }
        if (this.apart) return;
        ground.dirtyCoast = null;
        ground.dirtyPaint = null;
    }
    forget() {
        this.shown = null;
    }
    get lost(): boolean {
        return this.gl.isContextLost();
    }

    private part(w: number, r: Rect, unit: number, tex: WebGLTexture, format: number, type: number, data: Float32Array | Uint8Array) {
        if (r.x1 <= r.x0 || r.y1 <= r.y0) return;
        const { gl } = this;
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.pixelStorei(gl.UNPACK_ROW_LENGTH, w);
        gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, r.x0);
        gl.pixelStorei(gl.UNPACK_SKIP_ROWS, r.y0);
        gl.texSubImage2D(gl.TEXTURE_2D, 0, r.x0, r.y0, r.x1 - r.x0, r.y1 - r.y0, format, type, data);
        gl.pixelStorei(gl.UNPACK_ROW_LENGTH, 0);
        gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, 0);
        gl.pixelStorei(gl.UNPACK_SKIP_ROWS, 0);
    }

    draw(ground: Ground, view: Window, look: GroundLook) {
        const { gl, canvas } = this;
        if (gl.isContextLost()) return;
        this.upload(ground);
        const { theme } = look;
        const number = (name: string, value: number) => gl.uniform1f(this.at(name), value);
        const colors = (name: string, list: readonly string[]) => gl.uniform3fv(this.at(name), list.flatMap(rgb));
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.uniform2f(this.at("uFrom"), view.x, view.y);
        gl.uniform2f(this.at("uSpan"), canvas.width / view.scale, canvas.height / view.scale);
        gl.uniform2f(this.at("uMap"), ground.width, ground.height);
        gl.uniform2f(this.at("uGrid"), ground.w, ground.h);
        gl.uniform2f(this.at("uShift"), (look.seed * 37) % NOISE_SIZE, (look.seed * 91) % NOISE_SIZE);
        gl.uniform1i(this.at("uKind"), KINDS.indexOf(theme.kind));
        gl.uniform1i(this.at("uMarks"), MARKS.indexOf(look.marks === "auto" ? theme.marks : look.marks));
        number("uPixel", 1 / view.scale);
        number("uLineWidth", theme.coastWidth);
        number("uAge", theme.age);
        number("uRough", look.rough);
        number("uTorn", look.torn ? 1 : 0);
        colors("uDark[0]", theme.land.map(([dark]) => dark));
        colors("uLight[0]", theme.land.map(([, light]) => light));
        colors("uSea[0]", theme.sea);
        colors("uIce", [theme.ice]);
        colors("uSand", [theme.sand]);
        colors("uLine", [theme.coast]);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }

    /** Gives the memory of the graphics card back. */
    dispose() {
        this.gl.getExtension("WEBGL_lose_context")?.loseContext();
    }
}

function build(gl: WebGL2RenderingContext): WebGLProgram {
    const program = gl.createProgram()!;
    const shaders = ([[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const).map(([type, source]) => {
        const shader = gl.createShader(type)!;
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        gl.attachShader(program, shader);
        return shader;
    });
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost()) {
        throw new Error([gl.getProgramInfoLog(program), ...shaders.map((s) => gl.getShaderInfoLog(s))].filter(Boolean).join("\n"));
    }
    return program;
}

/** A new texture, left as the one in use. */
function texture(gl: WebGL2RenderingContext, unit: number, wrap: number): WebGLTexture {
    const tex = gl.createTexture()!;
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    return tex;
}
