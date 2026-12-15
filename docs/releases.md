# Publishing a version

ScribeForge updates itself from its own site. A version is published by leaving there its installers and a small signed file that announces them. `tools/release.mjs` prepares everything; pushing the site is what publishes it.

## Once

```bash
node tools/release.mjs keys
```

It makes the key that signs the versions. The private half goes to `.scribeforge/updates.key` in your user folder and never enters the repository. The public half is written to `src-tauri/updates.json`, which is built into the program: commit that file.

- Keep a copy of the private key somewhere safe. If it is lost, the copies already installed will not accept any other version, and their users will have to download it by hand.
- Show it to nobody. Whoever has it can sign a version as if it were yours.
- While `updates.json` has no keys, the program never looks for new versions and says so in Preferences.

The versions built before the key existed do not know it, so they cannot be updated: their users have to install the next one by hand, once.

## For each version

1. Write what is new in `docs/releases/<version>.json`, one sentence each, in both languages:

   ```json
   { "en": ["…"], "es": ["…"] }
   ```

2. Prepare it:

   ```bash
   node tools/release.mjs 0.2.0
   ```

3. Look at the site in `Web page/`, commit it and push it.
4. Commit the new version number in this repository.

The second step:

- sets the version in `package.json`, `package-lock.json`, `tauri.conf.json`, `Cargo.toml` and `Cargo.lock`;
- builds the two installers (`.exe` for one user, `.msi` for the whole computer);
- checks that the program does not carry the name of your user nor the folders of your computer;
- copies the installers to `Web page/downloads/` and takes away the ones of the version before;
- writes in both pages the number, the size, the date and the SHA-256;
- signs the announcement, `Web page/updates/latest.json`, and reads it again as the program will.

It commits nothing and pushes nothing. `node tools/release.mjs check` looks again at the announcement and the installers of the site.

## Signing the installers for Windows

The key above is what ScribeForge trusts. Windows trusts something else: a certificate sold by an authority. Without one, SmartScreen warns whoever downloads the installer by hand from the site.

The free way is the Microsoft Store, which signs its own copy: see [store.md](store.md). The installers of the site stay unsigned unless you buy a certificate.

With a certificate, put its settings in `.scribeforge/signing.json`, beside the key. They are the ones that [Tauri](https://v2.tauri.app/distribute/sign/windows/) takes, and they are merged into `tauri.conf.json` when building:

```json
{
  "bundle": {
    "windows": {
      "certificateThumbprint": "…",
      "digestAlgorithm": "sha256",
      "timestampUrl": "http://timestamp.digicert.com"
    }
  }
}
```

`signCommand` works too, for the services that keep the certificate in the cloud. The program and both installers are signed, and the tool says at the end whether Windows trusts them. When they are signed, the paragraph of the pages about "Windows protected your PC" has to be changed by hand.

## How a copy updates itself

`src-tauri/src/updates/` does it:

1. Once a day it asks for `updates/latest.json`. The request carries nothing about the user or the computer. A copy from the Microsoft Store never asks (`updates/store.rs`).
2. The announcement has to be signed (Ed25519) with one of the keys in `updates.json`. The text that is signed is exactly the one in `signed`. An older version is never offered, even well signed.
3. The installer is fetched to `%LOCALAPPDATA%/com.scribeforge.app/updates/`, and must have the length and the SHA-256 that the announcement gives. They are checked again before running it.
4. Before installing, the project is saved. If another window of ScribeForge is open it waits, because the installer would close it.
5. At the next start, the program compares its version with the one that was being installed, and says either what is new or that it could not be done.

To try it without publishing anything, run a development build with `SCRIBEFORGE_UPDATES` (the address of an announcement in `http://127.0.0.1:…`) and `SCRIBEFORGE_UPDATES_KEY` (its public key). Release builds ignore both and only accept `https`. The tool takes `--site` and `--home` to work with other folders.
