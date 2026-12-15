// The key that signs the announcements of new versions.
//
// The private half never enters the repository: it stays in the user's
// folder. The public half is written to src-tauri/updates.json and is built
// into the program, which then only believes announcements signed with it.

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";

const FILE = "updates.key";
const settingsPath = (root) => path.join(root, "src-tauri", "updates.json");

export function readSettings(root) {
    return JSON.parse(fs.readFileSync(settingsPath(root), "utf8"));
}

/** The 32 bytes of an Ed25519 public key, in base64. */
function publicOf(key) {
    return Buffer.from(crypto.createPublicKey(key).export({ format: "jwk" }).x, "base64url").toString("base64");
}

/** Ask for a passphrase without showing it. */
function ask(question) {
    const given = process.env.SCRIBEFORGE_KEY_PASSPHRASE;
    if (given !== undefined) return Promise.resolve(given);
    return new Promise((resolve) => {
        const line = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
        line.question(question, (answer) => {
            line.close();
            process.stdout.write("\n");
            resolve(answer);
        });
        line._writeToOutput = () => {};
    });
}

export async function makeKeys(root, home) {
    const file = path.join(home, FILE);
    if (fs.existsSync(file)) throw new Error(`There is a key already: ${file}\nWith another one, the copies that are installed would not believe the next versions.`);
    const { privateKey } = crypto.generateKeyPairSync("ed25519");
    const passphrase = await ask("Passphrase for the key (leave it empty for none): ");
    // It is typed without being seen: with a slip the key could never be opened.
    if (passphrase && (await ask("The same passphrase again: ")) !== passphrase) throw new Error("They are not the same. No key was made.");
    const lock = passphrase ? { cipher: "aes-256-cbc", passphrase } : {};
    fs.mkdirSync(home, { recursive: true });
    fs.writeFileSync(file, privateKey.export({ type: "pkcs8", format: "pem", ...lock }), { flag: "wx", mode: 0o600 });

    const settings = readSettings(root);
    settings.keys.push(publicOf(privateKey));
    fs.writeFileSync(settingsPath(root), JSON.stringify(settings, null, 2) + "\n");
    console.log(`The key is in ${file}`);
    console.log("Keep a copy of it somewhere else, and show it to nobody. Without it no installed copy can be updated; with it, anybody could sign a version as yours.");
    console.log("Its public half is now in src-tauri/updates.json: commit that file.");
}

/** The private key, checked against the one that the program knows. */
export async function openKey(root, home) {
    const file = path.join(home, FILE);
    if (!fs.existsSync(file)) throw new Error(`There is no key in ${home}. Make it first: node tools/release.mjs keys`);
    const pem = fs.readFileSync(file, "utf8");
    const locked = pem.includes("ENCRYPTED");
    let key;
    try {
        key = crypto.createPrivateKey({ key: pem, passphrase: locked ? await ask("Passphrase of the key: ") : undefined });
    } catch {
        throw new Error(locked ? "That is not the passphrase of the key." : `${file} is not a key.`);
    }
    if (!readSettings(root).keys.includes(publicOf(key))) throw new Error("src-tauri/updates.json does not have this key, so the program would not believe what it signs.");
    return key;
}

export function sign(key, text) {
    return crypto.sign(null, Buffer.from(text, "utf8"), key).toString("base64");
}

/** The same thing the program does (src-tauri/src/updates/release.rs). */
export function isSigned(keys, text, signature) {
    return keys.some((key) => {
        const jwk = { kty: "OKP", crv: "Ed25519", x: Buffer.from(key, "base64").toString("base64url") };
        return crypto.verify(null, Buffer.from(text, "utf8"), crypto.createPublicKey({ key: jwk, format: "jwk" }), Buffer.from(signature, "base64"));
    });
}
