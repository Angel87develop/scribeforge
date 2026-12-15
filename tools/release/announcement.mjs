// The announcement of a version, and the installers beside it.

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { isSigned, readSettings, sign } from "./keys.mjs";
import { compare } from "./version.mjs";

const LANGUAGES = ["en", "es"];
const announcementPath = (site) => path.join(site, "updates", "latest.json");

/** What is new in a version: `{ "en": ["…"], "es": ["…"] }`. */
export function readNotes(root, version) {
    const rel = `docs/releases/${version}.json`;
    const file = path.join(root, rel);
    if (!fs.existsSync(file)) throw new Error(`Write first what is new, in ${rel}: { "en": ["…"], "es": ["…"] }`);
    const notes = JSON.parse(fs.readFileSync(file, "utf8"));
    for (const lang of LANGUAGES) {
        const list = notes[lang];
        if (!Array.isArray(list) || !list.length || !list.every((note) => typeof note === "string" && note.trim())) throw new Error(`${rel} does not say what is new in "${lang}".`);
    }
    return Object.fromEntries(LANGUAGES.map((lang) => [lang, notes[lang]]));
}

const dayOf = (date) => [date.getFullYear(), date.getMonth() + 1, date.getDate()].map((n) => String(n).padStart(2, "0")).join("-");

/** An older version than the one that is announced would reach nobody. */
export function checkOrder(site, version) {
    const file = announcementPath(site);
    if (!fs.existsSync(file)) return;
    const last = JSON.parse(JSON.parse(fs.readFileSync(file, "utf8")).signed).version;
    if (compare(version, last) < 0) throw new Error(`The site already announces version ${last}.`);
}

/** Leave the installers in the site and say that they are there. */
export function announce({ root, site, version, date, notes, files, key }) {
    const downloads = path.join(site, "downloads");
    fs.mkdirSync(downloads, { recursive: true });
    for (const { path: from, name } of files) fs.copyFileSync(from, path.join(downloads, name));
    const names = files.map((f) => f.name);
    const old = fs.readdirSync(downloads).filter((name) => /^ScribeForge_[\d.]+_x64(-setup\.exe|\.msi)$/.test(name) && !names.includes(name));
    for (const name of old) fs.rmSync(path.join(downloads, name));

    // The program asks for <site>/updates/latest.json.
    const { address } = readSettings(root);
    const announced = {
        version,
        date: dayOf(date),
        notes,
        files: Object.fromEntries(files.map(({ kind, name, size, sha256 }) => [kind, { url: new URL(`../downloads/${name}`, address).href, size, sha256 }])),
    };
    const signed = JSON.stringify(announced);
    const file = announcementPath(site);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify({ signed, signature: sign(key, signed) }, null, 2) + "\n");
    return { announced, old };
}

/** Read the announcement as the program will, and look at each installer. */
export function checkSite(root, site) {
    const file = announcementPath(site);
    if (!fs.existsSync(file)) throw new Error("The site announces no version yet.");
    const { signed, signature } = JSON.parse(fs.readFileSync(file, "utf8"));
    if (!isSigned(readSettings(root).keys, signed, signature)) throw new Error("The announcement in the site is not signed with a key that the program knows.");
    const announced = JSON.parse(signed);
    for (const { url, size, sha256 } of Object.values(announced.files)) {
        const bytes = fs.readFileSync(path.join(site, "downloads", path.posix.basename(url)));
        const real = crypto.createHash("sha256").update(bytes).digest("hex");
        if (bytes.length !== size || real !== sha256) throw new Error(`${url} is not the file that was announced.`);
    }
    return announced;
}
