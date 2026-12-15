// The package for the Microsoft Store (.msix).
//
// The Store takes the program inside a package that says whose it is, signs
// it and updates it. Whose it is comes from Partner Center, where the name of
// the program is reserved: three values, kept beside the key and not in the
// repository.

import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";
import { programOf } from "./build.mjs";

const FILE = "store.json";
const NAME = "ScribeForge";
/** The slate around the page of the icon. */
const BACKGROUND = "#2C3E50";

// The three values, as Partner Center writes them in "Product identity".
const VALUES = [
    { key: "name", label: "Package/Identity/Name", right: (v) => /^[A-Za-z0-9.-]{3,50}$/.test(v), like: "12345Somebody.ScribeForge" },
    { key: "publisher", label: "Package/Identity/Publisher", right: (v) => /^CN=.+/.test(v), like: "CN=01234567-89AB-CDEF-0123-456789ABCDEF" },
    { key: "publisherName", label: "Package/Properties/PublisherDisplayName", right: (v) => v.length > 0 && v.length <= 256, like: "the name that everybody sees in the Store" },
];

function checkIdentity(identity, where) {
    for (const { key, label, right, like } of VALUES) {
        if (typeof identity[key] !== "string" || !right(identity[key])) throw new Error(`${where}: "${key}" has to be what Partner Center says in ${label} (for example: ${like}).`);
    }
    return identity;
}

/** Whose the package is. The first time it is asked, and kept. */
export async function storeIdentity(home) {
    const file = path.join(home, FILE);
    if (fs.existsSync(file)) return checkIdentity(JSON.parse(fs.readFileSync(file, "utf8")), file);
    if (!process.stdin.isTTY) throw new Error(`There is no ${file}. Run this in a terminal to write it.`);
    console.log("Whose the package is. Copy it from Partner Center: your app → Product management → Product identity.\n");
    // Line by line, so that nothing typed ahead is lost.
    const line = readline.createInterface({ input: process.stdin, terminal: false });
    const lines = line[Symbol.asyncIterator]();
    const identity = {};
    try {
        for (const { key, label, right, like } of VALUES) {
            for (;;) {
                process.stdout.write(`${label}: `);
                const { value, done } = await lines.next();
                if (done) throw new Error("\nNothing has been kept.");
                const answer = value.trim();
                if (right(answer)) {
                    identity[key] = answer;
                    break;
                }
                console.log(`  It does not look like one. For example: ${like}`);
            }
        }
    } finally {
        line.close();
    }
    fs.mkdirSync(home, { recursive: true });
    fs.writeFileSync(file, JSON.stringify(identity, null, 2) + "\n");
    console.log(`\nKept in ${file}\n`);
    return identity;
}

/** The Store admits no version that starts with 0 and keeps the fourth number
 *  for itself. One more in the first number is enough, and the order between
 *  versions stays: 0.2.0 is 1.2.0.0 and 1.0.0 is 2.0.0.0. */
export function packageVersion(version) {
    const [major, minor, patch] = version.split(".").map(Number);
    return [major + 1, minor, patch, 0].join(".");
}

const escape = (text) => text.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

export function manifest(identity, version) {
    const description = "Writing app for novels, scripts and other long projects";
    return `<?xml version="1.0" encoding="utf-8"?>
<Package
  xmlns="http://schemas.microsoft.com/appx/manifest/foundation/windows10"
  xmlns:uap="http://schemas.microsoft.com/appx/manifest/uap/windows10"
  xmlns:uap10="http://schemas.microsoft.com/appx/manifest/uap/windows10/10"
  xmlns:rescap="http://schemas.microsoft.com/appx/manifest/foundation/windows10/restrictedcapabilities"
  IgnorableNamespaces="uap uap10 rescap">
  <Identity Name="${escape(identity.name)}" Publisher="${escape(identity.publisher)}" Version="${packageVersion(version)}" ProcessorArchitecture="x64" />
  <Properties>
    <DisplayName>${NAME}</DisplayName>
    <PublisherDisplayName>${escape(identity.publisherName)}</PublisherDisplayName>
    <Description>${description}</Description>
    <Logo>Assets\\StoreLogo.png</Logo>
  </Properties>
  <Dependencies>
    <TargetDeviceFamily Name="Windows.Desktop" MinVersion="10.0.19041.0" MaxVersionTested="10.0.26100.0" />
  </Dependencies>
  <Resources>
    <Resource Language="en-US" />
    <Resource Language="es-ES" />
  </Resources>
  <Applications>
    <Application Id="${NAME}" Executable="${NAME}.exe" uap10:RuntimeBehavior="packagedClassicApp" uap10:TrustLevel="mediumIL">
      <uap:VisualElements DisplayName="${NAME}" Description="${description}" BackgroundColor="${BACKGROUND}" Square150x150Logo="Assets\\Square150x150Logo.png" Square44x44Logo="Assets\\Square44x44Logo.png" />
    </Application>
  </Applications>
  <Capabilities>
    <rescap:Capability Name="runFullTrust" />
  </Capabilities>
</Package>
`;
}

// Each picture, by the size that Windows will look for.
const SCALES = [100, 125, 150, 200, 400];
const TARGETS = [16, 20, 24, 30, 32, 36, 40, 48, 60, 64, 72, 80, 96, 256];

/** What each file is called and how many pixels it has. */
function pictures() {
    const list = [];
    for (const [name, base] of [["StoreLogo", 50], ["Square44x44Logo", 44], ["Square150x150Logo", 150]]) {
        for (const scale of SCALES) list.push([`${name}.scale-${scale}.png`, Math.round((base * scale) / 100)]);
    }
    for (const size of TARGETS) {
        // Without the last two, Windows puts the icon of the taskbar, small, on a plate.
        for (const form of ["", "_altform-unplated", "_altform-lightunplated"]) list.push([`Square44x44Logo.targetsize-${size}${form}.png`, size]);
    }
    return list;
}

function run(program, args, what, options = {}) {
    const { status, stdout, stderr } = spawnSync(program, args, { encoding: "utf8", ...options });
    if (status !== 0) throw new Error(`${what}\n${stdout ?? ""}${stderr ?? ""}`.trim());
}

/** The newest makeappx and makepri that the Windows SDK left here. */
function sdkTools() {
    const kits = path.join(process.env["ProgramFiles(x86)"] ?? "C:\\Program Files (x86)", "Windows Kits", "10", "bin");
    const versions = fs.existsSync(kits) ? fs.readdirSync(kits).filter((name) => /^10\.[\d.]+$/.test(name)) : [];
    versions.sort((a, b) => b.localeCompare(a, "en", { numeric: true }));
    const tools = ["makeappx.exe", "makepri.exe"];
    for (const version of versions) {
        const paths = tools.map((tool) => path.join(kits, version, "x64", tool));
        if (paths.every((file) => fs.existsSync(file))) return { makeappx: paths[0], makepri: paths[1] };
    }
    throw new Error("The Windows SDK is missing (makeappx.exe and makepri.exe). It comes with Visual Studio, or from https://developer.microsoft.com/windows/downloads/windows-sdk/");
}

function drawPictures(root, folder, work) {
    const list = pictures();
    const sizes = [...new Set(list.map(([, size]) => size))];
    const cli = path.join(root, "node_modules", "@tauri-apps", "cli", "tauri.js");
    const drawn = path.join(work, "icons");
    run(process.execPath, [cli, "icon", path.join(root, "icon-source.png"), "--output", drawn, ...sizes.flatMap((size) => ["--png", String(size)])], "The icons could not be drawn.", { cwd: root });
    fs.mkdirSync(folder, { recursive: true });
    for (const [name, size] of list) fs.copyFileSync(path.join(drawn, `${size}x${size}.png`), path.join(folder, name));
}

/** Leave the package ready to be sent. Beside it stays the folder with what
 *  it has inside, to try it on this computer. */
export function makePackage(root, version, identity) {
    const tools = sdkTools();
    const work = path.join(root, "src-tauri", "target", "release", "bundle", "msix");
    const inside = path.join(work, "inside");
    fs.rmSync(work, { recursive: true, force: true });
    fs.mkdirSync(inside, { recursive: true });

    fs.copyFileSync(programOf(root, version), path.join(inside, `${NAME}.exe`));
    drawPictures(root, path.join(inside, "Assets"), work);
    fs.writeFileSync(path.join(inside, "AppxManifest.xml"), manifest(identity, version));

    // The index of the pictures: from it Windows takes the right size.
    const config = path.join(work, "priconfig.xml");
    run(tools.makepri, ["createconfig", "/cf", config, "/dq", "en-US", "/o"], "The pictures could not be indexed.");
    run(tools.makepri, ["new", "/pr", inside, "/cf", config, "/mn", path.join(inside, "AppxManifest.xml"), "/of", path.join(inside, "resources.pri"), "/o"], "The pictures could not be indexed.");

    const file = path.join(work, `${NAME}_${version}_x64.msix`);
    run(tools.makeappx, ["pack", "/d", inside, "/p", file, "/o"], "The package could not be made.");
    fs.rmSync(path.join(work, "icons"), { recursive: true, force: true });
    fs.rmSync(config, { force: true });
    return { file, inside, size: fs.statSync(file).size };
}
