// The groups, in the order the gallery shows them.

import classic from "./classic.mjs";
import flourishes from "./flourishes.mjs";
import botanical from "./botanical.mjs";
import romance from "./romance.mjs";
import fantasy from "./fantasy.mjs";
import night from "./night.mjs";
import mystery from "./mystery.mjs";
import adventure from "./adventure.mjs";
import scifi from "./scifi.mjs";
import modern from "./modern.mjs";
import everyday from "./everyday.mjs";

export const GROUPS = [
    { id: "classic", name: "Classic", designs: classic },
    { id: "modern", name: "Modern", designs: modern },
    { id: "flourishes", name: "Flourishes", designs: flourishes },
    { id: "botanical", name: "Botanical", designs: botanical },
    { id: "romance", name: "Romance", designs: romance },
    { id: "fantasy", name: "Fantasy", designs: fantasy },
    { id: "night", name: "Night sky", designs: night },
    { id: "mystery", name: "Mystery and horror", designs: mystery },
    { id: "adventure", name: "Adventure", designs: adventure },
    { id: "scifi", name: "Science fiction", designs: scifi },
    { id: "everyday", name: "Everyday", designs: everyday },
];
