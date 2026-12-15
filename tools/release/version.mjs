// The version number, which is written in five files.

import fs from "node:fs";
import path from "node:path";

export const isVersion = (text) => /^\d+\.\d+\.\d+$/.test(text);

export function sourceVersion(root) {
    return JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8")).version;
}

/** Below zero when `a` is older than `b`. */
export function compare(a, b) {
    const [x, y] = [a, b].map((v) => v.split(".").map(Number));
    return x[0] - y[0] || x[1] - y[1] || x[2] - y[2];
}

export function setVersion(root, version) {
    const old = sourceVersion(root);
    if (compare(version, old) < 0) throw new Error(`This is already version ${old}; ${version} is older.`);
    const places = [
        ["package.json", `"version": "${old}"`, 1],
        // Its own version, and the one of the package inside it.
        ["package-lock.json", `"version": "${old}"`, 2],
        ["src-tauri/tauri.conf.json", `"version": "${old}"`, 1],
        ["src-tauri/Cargo.toml", `version = "${old}"`, 1],
        ["src-tauri/Cargo.lock", `name = "scribeforge"\nversion = "${old}"`, 1],
    ];
    const ready = places.map(([rel, wanted, times]) => {
        const file = path.join(root, rel);
        let text = fs.readFileSync(file, "utf8");
        // The places keep the line endings that they have.
        const find = text.includes("\r\n") ? wanted.replace("\n", "\r\n") : wanted;
        let from = 0;
        for (let i = 0; i < times; i++) {
            const at = text.indexOf(find, from);
            if (at < 0) throw new Error(`${rel} does not have version ${old} where it should.`);
            const made = find.replace(old, version);
            text = text.slice(0, at) + made + text.slice(at + find.length);
            from = at + made.length;
        }
        return [file, text];
    });
    for (const [file, text] of ready) fs.writeFileSync(file, text);
}
