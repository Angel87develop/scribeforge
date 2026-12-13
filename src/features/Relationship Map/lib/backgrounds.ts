/// What the map lies on. `relationship-map.css` draws them.

export const BACKGROUNDS: { id: string; name: string }[] = [
    { id: "kraft", name: "Kraft paper" },
    { id: "paper", name: "White paper" },
    { id: "dots", name: "Dots" },
    { id: "grid", name: "Graph paper" },
    { id: "cork", name: "Cork" },
    { id: "night", name: "Night" },
];

export const findBackground = (id: string | undefined): string => (BACKGROUNDS.find((b) => b.id === id) ?? BACKGROUNDS[0]).id;

/** Distance between the dots of the background on screen: never so near that
 *  they become a stain. */
export function gridStep(zoom: number): number {
    let step = 24 * zoom;
    while (step < 15) step *= 2;
    return step;
}
