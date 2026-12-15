// Building the installers that are given to everybody.

import { spawnSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const releaseFolder = (root) => path.join(root, "src-tauri", "target", "release");

/** Rust writes in the program the folders it was built in, and with them the
 *  name of whoever built it. These take their place. */
function remap(root) {
    const home = os.homedir();
    const cargo = process.env.CARGO_HOME ?? path.join(home, ".cargo");
    // The last one that fits is the one that counts.
    return [
        [home, "/home"],
        [cargo, "/cargo"],
        [root, "/scribeforge"],
    ].map(([from, to]) => `--remap-path-prefix=${from}=${to}`);
}

/** `what`: the installers, or only the program. */
export function build(root, home, what = ["--bundles", "nsis,msi"]) {
    const signing = path.join(home, "signing.json");
    const args = [path.join(root, "node_modules", "@tauri-apps", "cli", "tauri.js"), "build", ...what];
    if (fs.existsSync(signing)) args.push("--config", signing);
    // This variable admits folders with spaces, which RUSTFLAGS does not.
    const env = { ...process.env, CARGO_ENCODED_RUSTFLAGS: remap(root).join("\x1f") };
    const { status } = spawnSync(process.execPath, args, { cwd: root, env, stdio: "inherit" });
    if (status !== 0) throw new Error("ScribeForge could not be built.");
}

/** The program must not say who built it or where. */
export function checkPrivate(root) {
    const home = os.homedir();
    const user = os.userInfo().username;
    const secrets = [home, home.replaceAll("\\", "/"), `\\${user}\\`, `/${user}/`];
    const program = releaseFolder(root);
    const places = fs.readdirSync(program).filter((name) => name.endsWith(".exe")).map((name) => path.join(program, name));
    const pages = path.join(root, "dist");
    for (const name of fs.readdirSync(pages, { recursive: true })) {
        const file = path.join(pages, name);
        if (fs.statSync(file).isFile()) places.push(file);
    }
    for (const file of places) {
        const bytes = fs.readFileSync(file);
        for (const secret of secrets) {
            if (bytes.includes(secret) || bytes.includes(Buffer.from(secret, "utf16le"))) {
                throw new Error(`${file} says "${secret}": it cannot be given to anybody like this.`);
            }
        }
    }
}

/** The two installers of a version, with what the announcement says of them. */
export function installersOf(root, version) {
    const find = (kind, ending) => {
        const folder = path.join(releaseFolder(root), "bundle", kind);
        const names = fs.existsSync(folder) ? fs.readdirSync(folder) : [];
        const name = names.find((n) => n.endsWith(ending) && n.includes(`_${version}_x64`));
        if (!name) throw new Error(`There is no ${ending} of version ${version} in ${folder}.`);
        const bytes = fs.readFileSync(path.join(folder, name));
        return {
            kind,
            path: path.join(folder, name),
            name: kind === "nsis" ? `ScribeForge_${version}_x64-setup.exe` : `ScribeForge_${version}_x64.msi`,
            size: bytes.length,
            sha256: crypto.createHash("sha256").update(bytes).digest("hex"),
        };
    };
    return [find("nsis", ".exe"), find("msi", ".msi")];
}

/** The program itself, which has to be of that version. */
export function programOf(root, version) {
    const file = path.join(releaseFolder(root), "scribeforge.exe");
    if (!fs.existsSync(file)) throw new Error(`There is no ${file}.`);
    const ask = `(Get-Item -LiteralPath '${file.replaceAll("'", "''")}').VersionInfo.ProductVersion`;
    const built = spawnSync("powershell.exe", ["-NoProfile", "-Command", ask], { encoding: "utf8" }).stdout?.trim();
    if (built !== version) throw new Error(`${file} is version ${built}, and not ${version}. Build it again (without --no-build).`);
    return file;
}

/** What Windows will say of the signature of an installer. */
export function signatureOf(file) {
    const ask = `(Get-AuthenticodeSignature -LiteralPath '${file.replaceAll("'", "''")}').Status`;
    const status = spawnSync("powershell.exe", ["-NoProfile", "-Command", ask], { encoding: "utf8" }).stdout?.trim();
    if (status === "Valid") return "signed";
    return status === "NotSigned" ? "without a signature" : `signed, but Windows does not trust it (${status || "unknown"})`;
}
