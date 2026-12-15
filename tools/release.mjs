// Publish a version of ScribeForge.
//
// Once, on the computer that publishes:
//   node tools/release.mjs keys        make the key that signs the versions
//
// For each version:
//   1. write what is new in docs/releases/<version>.json
//   2. node tools/release.mjs <version>
//   3. look at the site, commit it and push it
//
// The second step sets the version, builds the installers, checks that they
// tell nothing about this computer, and leaves in the site the installers,
// the pages that name them and the signed announcement that ScribeForge reads
// (updates/latest.json). It commits nothing and pushes nothing.
//
//   node tools/release.mjs check       check the announcement in the site
//
// For the Microsoft Store:
//   node tools/release.mjs store <version>
// It builds the program and puts it in a package (.msix), which is sent by
// hand in Partner Center. The Store signs it. It needs neither the key nor
// the site. The first time it asks whose the package is.
//
// Options:
//   --site <folder>   the site ("Web page" by default)
//   --home <folder>   where the key is (".scribeforge" in the user's folder)
//   --no-build        use what is already built
//
// With a certificate, the installers are signed too: a file signing.json
// beside the key, with the settings that Tauri takes for it. For example:
//   { "bundle": { "windows": { "certificateThumbprint": "…",
//     "digestAlgorithm": "sha256", "timestampUrl": "http://timestamp.digicert.com" } } }
// It is merged into tauri.conf.json, so "signCommand" works as well.

import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build, checkPrivate, installersOf, programOf, signatureOf } from "./release/build.mjs";
import { makeKeys, openKey } from "./release/keys.mjs";
import { announce, checkOrder, checkSite, readNotes } from "./release/announcement.mjs";
import { checkPages, updatePages } from "./release/pages.mjs";
import { makePackage, packageVersion, storeIdentity } from "./release/store.mjs";
import { isVersion, setVersion, sourceVersion } from "./release/version.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function readArgs(args) {
    const out = { command: "", version: "", site: path.join(ROOT, "Web page"), home: path.join(os.homedir(), ".scribeforge"), build: true };
    while (args.length) {
        const arg = args.shift();
        if (arg === "--site") out.site = path.resolve(args.shift() ?? "");
        else if (arg === "--home") out.home = path.resolve(args.shift() ?? "");
        else if (arg === "--no-build") out.build = false;
        else if (out.command === "store" && isVersion(arg) && !out.version) out.version = arg;
        else if (arg.startsWith("--") || out.command) throw new Error(`What is "${arg}"? See the top of tools/release.mjs.`);
        else out.command = arg;
    }
    return out;
}

function useVersion(version) {
    const before = sourceVersion(ROOT);
    if (version === before) return;
    setVersion(ROOT, version);
    console.log(`Version ${before} → ${version}`);
}

async function forStore(version, { home, build: building }) {
    const identity = await storeIdentity(home);
    // Without building, what is built has to be that version: it is looked at before changing anything.
    if (!building) programOf(ROOT, version);
    useVersion(version);
    if (building) build(ROOT, home, ["--no-bundle"]);
    checkPrivate(ROOT);
    const { file, inside, size } = makePackage(ROOT, version, identity);
    console.log(`\nThe package of version ${version} (${packageVersion(version)} for the Store) is ready: ${(size / 1048576).toFixed(1)} MB`);
    console.log(`  ${file}`);
    console.log("\nTo try it on this computer before sending it, with the developer mode of Windows:");
    console.log(`  Add-AppxPackage -Register "${path.join(inside, "AppxManifest.xml")}"`);
    console.log("\nNothing has been sent. Send it in Partner Center, as docs/store.md explains.");
}

async function publish(version, { site, home, build: building }) {
    // Everything that can be wrong is looked at before the long part.
    const date = new Date();
    const notes = readNotes(ROOT, version);
    checkOrder(site, version);
    checkPages(site, version, date);
    const key = await openKey(ROOT, home);
    useVersion(version);
    if (building) build(ROOT, home);
    checkPrivate(ROOT);
    const files = installersOf(ROOT, version);
    const signed = files.map((file) => signatureOf(file.path));

    const { announced, old } = announce({ root: ROOT, site, version, date, notes, files, key });
    updatePages(site, version, date, announced.files.nsis);
    checkSite(ROOT, site);

    console.log(`\nVersion ${version} is in ${site}`);
    for (const [i, file] of files.entries()) console.log(`  ${file.name}  ${(file.size / 1048576).toFixed(1)} MB  ${signed[i]}`);
    for (const name of old) console.log(`  ${name}  taken away`);
    if (signed.every((s) => s === "signed")) console.log("\nThe installers are signed: the pages still say that they are not (look for “Windows protected your PC”).");
    console.log("\nNothing has been published. To publish it, commit the site and push it.");
}

async function main() {
    const options = readArgs(process.argv.slice(2));
    if (options.command === "keys") return makeKeys(ROOT, options.home);
    if (options.command === "check") {
        const { version, files } = checkSite(ROOT, options.site);
        return console.log(`The announcement of version ${version} is right: ${Object.keys(files).join(" and ")}.`);
    }
    if (options.command === "store") return forStore(options.version || sourceVersion(ROOT), options);
    if (isVersion(options.command)) return publish(options.command, options);
    throw new Error("Say which version, for example: node tools/release.mjs 0.2.0");
}

main().catch((e) => {
    console.error(`\n${e.message}`);
    process.exit(1);
});
