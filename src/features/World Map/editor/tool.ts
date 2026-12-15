/// What a tool is.

/** Where the pointer is. */
export interface Touch {
    /** In the map. */
    x: number;
    y: number;
    /** In pixels of the canvas. */
    sx: number;
    sy: number;
    shift: boolean;
    alt: boolean;
    ctrl: boolean;
}

export interface Tool {
    /** A CSS cursor. */
    cursor: string;
    down(at: Touch): void;
    /** With the button down. */
    move(at: Touch): void;
    up(at: Touch): void;
    /** Without the button. Returns the cursor when it depends on the place. */
    hover?(at: Touch | null): string | void;
    double?(at: Touch): void;
    /** True when the key was for this tool. */
    key?(e: KeyboardEvent): boolean;
    /** Leaves what was half done. False when there was nothing. */
    cancel?(): boolean;
    /** Takes back the last bit of what is half done. False without it. */
    undo?(): boolean;
    /** Another tool is taken. */
    leave?(): void;
    /** Draws over the map, in its units. `px` is one pixel of the page. */
    paint?(c: CanvasRenderingContext2D, px: number): void;
}
