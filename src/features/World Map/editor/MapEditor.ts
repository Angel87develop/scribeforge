/// An open map: what it holds, what is selected, how it is seen, and the way
/// back of each change. It draws on its canvases when something changes, and
/// tells the panels (`hooks/useEditor.ts`).

import type { GroundRenderer } from "../engine/ground/renderer";
import type { Ground, Patch } from "../engine/ground/raster";
import type { P } from "../engine/pen";
import type { Traveller } from "../engine/scene/journeys";
import type { PlaceInfo } from "../engine/scene/pins";
import { paintScene, type SceneInfo } from "../engine/scene/scene";
import { Sprites } from "../engine/sprites";
import { themeOf, type Theme } from "../engine/themes";
import { find, NOTHING, type Found, type Ids } from "../lib/edit";
import type { TravelMode, WorldMap } from "../lib/model";
import type { Sight } from "./hit";
import { keepSettings, readSettings, type Settings, type ToolId } from "./settings";
import type { Tool } from "./tool";
import { toolOf } from "./tools";

/** Parts of the screen that have to be drawn again. */
const GROUND = 1;
const SCENE = 2;
const OVER = 4;
const ALL = 7;

/** Time for new drawings in each frame; the rest wait for the next one. */
const DRAW_MS = 12;
/** Changes of the same thing within this time are one step back. */
const GROUP_MS = 1500;
const MAX_STEPS = 150;
/** What the kept ground can take, in bytes. */
const MAX_PATCHES = 220_000_000;
const MAX_SCALE = 3.5;

interface Step {
    map: WorldMap;
    patch: Patch | null;
}

export interface Insets {
    left: number;
    right: number;
    top: number;
    bottom: number;
}

export interface Screens {
    ground: HTMLCanvasElement;
    scene: HTMLCanvasElement;
    over: HTMLCanvasElement;
}

/** Kept from one map to the next: making the drawings takes time. */
const sprites = new Sprites();

export class MapEditor {
    selection: Ids = NOTHING;
    settings = readSettings();
    tool: Tool;
    toolId: ToolId = "hand";
    /** The journey that is being made or looked at. */
    journey: string | null = null;
    stop: string | null = null;
    /** The place that the next click puts on the map. */
    placing: string | null = null;
    /** The points of the ruler. */
    measured: P[] = [];
    travellers: Traveller[] = [];
    pictures = new Map<string, ImageBitmap>();
    places: ReadonlyMap<string, PlaceInfo> = new Map();
    modes: readonly TravelMode[] = [];
    language = "en";
    /** What the panels cover. */
    insets: Insets = { left: 0, right: 0, top: 0, bottom: 0 };

    /** The map point at the top left corner, and pixels of the page for each
     *  map unit. */
    view = { x: 0, y: 0, scale: 0.25 };
    size = { w: 0, h: 0 };

    /** Grows with each change of the ground. */
    groundTurn = 0;
    /** Called after each change that has to be saved. */
    onChange: () => void = () => undefined;
    /** A map or a sheet is opened from the map. */
    onOpenPlace: (place: string) => void = () => undefined;
    /** Puts the cursor where the selected text is written. */
    write: (() => void) | null = null;

    version = 0;
    private readonly listeners = new Set<() => void>();
    private telling = false;
    private screens: Screens | null = null;
    private renderer: GroundRenderer | null = null;
    private dirty = 0;
    private frame = 0;
    private past: Step[] = [];
    private future: Step[] = [];
    private last = { group: "", time: 0 };
    private held: WorldMap | null = null;

    constructor(
        public map: WorldMap,
        readonly ground: Ground,
        readonly readOnly: boolean,
    ) {
        this.tool = toolOf("hand", this);
    }

    get theme(): Theme {
        return themeOf(this.map.look.style);
    }
    get sight(): Sight {
        return { map: this.map, theme: this.theme, pictures: this.pictures, places: this.places };
    }
    /** Map units in a pixel of the page. */
    get pixel(): number {
        return 1 / this.view.scale;
    }

    // ---- The panels ---------------------------------------------------------

    subscribe = (fn: () => void) => {
        this.listeners.add(fn);
        return () => void this.listeners.delete(fn);
    };
    snapshot = () => this.version;

    /** Tells the panels in the next frame, once for all that changed. */
    tell() {
        this.telling = true;
        this.ask(0);
    }

    // ---- The screen ---------------------------------------------------------

    mount(screens: Screens, renderer: GroundRenderer | null) {
        this.screens = screens;
        this.renderer = renderer;
        this.ask(ALL);
    }
    unmount() {
        cancelAnimationFrame(this.frame);
        this.frame = 0;
        this.screens = null;
        this.renderer = null;
    }

    resize(w: number, h: number) {
        const first = !this.size.w;
        this.size = { w, h };
        const dpr = window.devicePixelRatio || 1;
        for (const canvas of Object.values(this.screens ?? {}) as HTMLCanvasElement[]) {
            canvas.width = Math.max(1, Math.round(w * dpr));
            canvas.height = Math.max(1, Math.round(h * dpr));
        }
        if (first) this.fit();
        // At once: a resized canvas is empty until it is drawn.
        this.dirty = ALL;
        this.draw();
    }

    private ask(what: number) {
        this.dirty |= what;
        if (!this.frame) this.frame = requestAnimationFrame(this.draw);
    }
    redraw = () => this.ask(ALL);
    redrawGround = () => this.ask(GROUND);
    redrawScene = () => this.ask(SCENE | OVER);
    redrawOver = () => this.ask(OVER);

    private draw = () => {
        cancelAnimationFrame(this.frame);
        this.frame = 0;
        const { dirty, screens, view } = this;
        this.dirty = 0;
        if (screens && this.size.w) {
            const dpr = screens.scene.width / this.size.w;
            const { look, backdrop } = this.map;
            const alone = !!backdrop?.alone;
            if (dirty & GROUND && this.renderer) {
                screens.ground.style.visibility = alone ? "hidden" : "";
                if (!alone) this.renderer.draw(this.ground, { x: view.x, y: view.y, scale: view.scale * dpr }, { theme: this.theme, seed: look.seed, rough: look.rough, marks: look.marks, torn: look.torn });
            }
            if (dirty & SCENE) {
                const c = screens.scene.getContext("2d")!;
                c.clearRect(0, 0, screens.scene.width, screens.scene.height);
                sprites.allow(DRAW_MS);
                paintScene(c, this.map, { x: view.x, y: view.y, scale: view.scale * dpr, w: screens.scene.width, h: screens.scene.height }, this.info(sprites));
                if (sprites.waiting) this.ask(SCENE);
            }
            if (dirty & OVER) {
                const c = screens.over.getContext("2d")!;
                c.clearRect(0, 0, screens.over.width, screens.over.height);
                c.save();
                c.scale(view.scale * dpr, view.scale * dpr);
                c.translate(-view.x, -view.y);
                this.tool.paint?.(c, this.pixel);
                c.restore();
            }
        }
        if (!this.telling) return;
        this.telling = false;
        this.version++;
        this.listeners.forEach((fn) => fn());
    };

    info(from: Sprites): SceneInfo {
        return { theme: this.theme, sprites: from, pictures: this.pictures, places: this.places, language: this.language, journey: this.journey, travellers: this.travellers };
    }

    // ---- How it is seen -------------------------------------------------------

    private see(view: MapEditor["view"]) {
        this.view = view;
        this.ask(ALL);
        this.tell();
    }
    /** The smallest size it can be seen at. */
    private get least() {
        return Math.min(0.2, this.whole().scale * 0.5);
    }
    private whole() {
        const { insets: i, size, map } = this;
        const w = Math.max(80, size.w - i.left - i.right);
        const h = Math.max(80, size.h - i.top - i.bottom);
        const scale = Math.min(w / map.width, h / map.height);
        return { scale, x: map.width / 2 - (i.left + w / 2) / scale, y: map.height / 2 - (i.top + h / 2) / scale };
    }
    fit() {
        this.see(this.whole());
    }
    panBy(dx: number, dy: number) {
        const { x, y, scale } = this.view;
        const { map, size } = this;
        // A corner of the map always stays in sight.
        const keep = 80 / scale;
        const within = (v: number, side: number, seen: number) => Math.min(side - keep, Math.max(keep - seen / scale, v));
        this.see({ scale, x: within(x - dx / scale, map.width, size.w), y: within(y - dy / scale, map.height, size.h) });
    }
    /** `sx` and `sy` are pixels of the canvas, and stay over the same point. */
    zoomAt(sx: number, sy: number, factor: number) {
        const { x, y, scale } = this.view;
        const next = Math.min(MAX_SCALE, Math.max(this.least, scale * factor));
        this.see({ scale: next, x: x + sx / scale - sx / next, y: y + sy / scale - sy / next });
    }
    zoom(factor: number) {
        const { insets: i, size } = this;
        this.zoomAt((i.left + size.w - i.right) / 2, (i.top + size.h - i.bottom) / 2, factor);
    }
    goTo(x: number, y: number, scale = Math.max(this.view.scale, this.whole().scale * 2.4)) {
        const { insets: i, size } = this;
        this.see({ scale, x: x - (i.left + size.w - i.right) / 2 / scale, y: y - (i.top + size.h - i.bottom) / 2 / scale });
    }

    // ---- Tools and selection ----------------------------------------------------

    use(id: ToolId) {
        if (this.readOnly && id !== "hand" && id !== "ruler" && id !== "journeys") return;
        this.tool.leave?.();
        this.toolId = id;
        this.tool = toolOf(id, this);
        if (id !== "hand" && id !== "select" && id !== "text") this.selection = NOTHING;
        this.ask(OVER | SCENE);
        this.tell();
    }
    set<K extends keyof Settings>(tool: K, patch: Partial<Settings[K]>) {
        this.settings = { ...this.settings, [tool]: { ...this.settings[tool], ...patch } };
        keepSettings(this.settings);
        this.ask(OVER);
        this.tell();
    }
    select(ids: Ids) {
        this.selection = ids;
        this.ask(OVER);
        this.tell();
    }
    get one(): Found | null {
        return this.selection.size === 1 ? find(this.map, [...this.selection][0]) : null;
    }
    place(place: string | null) {
        this.placing = place;
        this.ask(OVER);
        this.tell();
    }
    follow(journey: string | null, stop: string | null = null) {
        this.journey = journey;
        this.stop = stop;
        this.ask(SCENE | OVER);
        this.tell();
    }
    setTravellers(list: Traveller[]) {
        if (!list.length && !this.travellers.length) return;
        this.travellers = list;
        this.ask(SCENE);
    }
    setPlaces(places: ReadonlyMap<string, PlaceInfo>) {
        this.places = places;
        this.ask(SCENE | OVER);
    }

    // ---- Changes ----------------------------------------------------------------

    private show(map: WorldMap) {
        const before = this.map;
        this.map = map;
        this.ask(before.look !== map.look || before.backdrop !== map.backdrop ? ALL : SCENE | OVER);
        this.tell();
    }
    private record(step: Step, group = "") {
        const now = performance.now();
        const same = group !== "" && group === this.last.group && now - this.last.time < GROUP_MS && this.past.length > 0;
        this.last = { group, time: now };
        this.future = [];
        if (!same) this.past.push(step);
        let room = MAX_PATCHES;
        let kept = 0;
        while (kept < Math.min(MAX_STEPS, this.past.length)) {
            room -= weight(this.past[this.past.length - 1 - kept].patch);
            if (room < 0 && kept > 0) break;
            kept++;
        }
        this.past.splice(0, this.past.length - kept);
        this.onChange();
    }

    /** Changes the map. With a `group`, the ones of that group that follow
     *  each other (typing, a slider) are undone together. */
    change(update: (map: WorldMap) => WorldMap, group?: string) {
        if (this.readOnly) return;
        const before = this.map;
        const next = update(before);
        if (next === before) return;
        this.record({ map: before, patch: null }, group);
        this.show(next);
    }
    /** A change that goes on while the pointer is down: `hold`, then `live` as
     *  many times as needed, and `drop` at the end. */
    hold(): WorldMap {
        this.held = this.map;
        return this.map;
    }
    live(map: WorldMap) {
        this.show(map);
    }
    drop() {
        const { held } = this;
        this.held = null;
        if (!held || held === this.map) return;
        this.record({ map: held, patch: null });
        this.tell();
    }
    cancelHold() {
        if (this.held) this.show(this.held);
        this.held = null;
    }

    /** Changes the ground, and the map too if it is given. */
    reshape(work: () => void, map: WorldMap = this.map) {
        this.ground.begin();
        work();
        this.endStroke(map);
    }
    /** For a stroke that began with `ground.begin()`. */
    endStroke(map: WorldMap = this.map) {
        const patch = this.ground.end();
        if (!patch && map === this.map) return;
        this.record({ map: this.map, patch });
        if (patch) this.groundTurn++;
        this.show(map);
        this.ask(ALL);
    }

    get canUndo() {
        return this.past.length > 0;
    }
    get canRedo() {
        return this.future.length > 0;
    }
    undo = () => {
        if (!this.tool.undo?.()) this.step(this.past, this.future);
    };
    redo = () => this.step(this.future, this.past);
    private step(from: Step[], to: Step[]) {
        const step = from.pop();
        if (!step) return;
        if (step.patch) {
            this.ground.swap(step.patch);
            this.groundTurn++;
        }
        to.push({ map: this.map, patch: step.patch });
        this.last = { group: "", time: 0 };
        const gone = [...this.selection].filter((id) => !find(step.map, id));
        if (gone.length) this.selection = new Set([...this.selection].filter((id) => !gone.includes(id)));
        this.show(step.map);
        this.ask(ALL);
        this.onChange();
    }
}

function weight(patch: Patch | null): number {
    let sum = 0;
    for (const { land, paint } of patch?.values() ?? []) sum += (land?.length ?? 0) + (paint?.length ?? 0);
    return sum;
}
