# The Microsoft Store

The Store is the free way to give ScribeForge a signature that Windows trusts: Microsoft signs the package itself, and nobody who installs it from there sees the "Windows protected your PC" warning. The copy on the site goes on as before and updates itself; the copy from the Store is updated by the Store.

Partner Center is used by hand. `tools/release.mjs` only makes the package, and the texts and pictures are ready in `docs/store/`.

## Once

1. **Open a developer account.** An individual account is free: https://storedeveloper.microsoft.com, with a personal Microsoft account. Microsoft checks who you are with a photo of an identity document and a selfie. Do it yourself: Microsoft asks that registration, verification and agreements are done by a person.
   - The *publisher display name* is what everybody sees in the Store beside ScribeForge. Microsoft says an individual account publishes under your own name, and does not say clearly whether another one is accepted.
   - Partner Center may ask whether you are a *trader* in the European Union (Account settings → Legal info). If you are, EU rules make the Store show your contact details on the page of the program.
   - The publisher display name and the e-mail of the account are given to IARC, which gives the age rating.
2. **Reserve the name.** Apps and games → New product → MSIX or PWA app → `ScribeForge`. The reservation lasts three months; send the first submission before.
3. **Copy whose the package is.** The program → Product management → Product identity. Three values are needed: `Package/Identity/Name`, `Package/Identity/Publisher` and `Package/Properties/PublisherDisplayName`.
4. **Make the package.**

   ```bash
   node tools/release.mjs store 0.2.0
   ```

   The first time it asks the three values, and keeps them in `.scribeforge/store.json` in your user folder, beside the key of the updates; they never enter the repository. It needs the Windows SDK (`makeappx.exe` and `makepri.exe`), which comes with Visual Studio. The package goes to `src-tauri/target/release/bundle/msix/ScribeForge_<version>_x64.msix`. It is not signed: the Store signs it.

5. **Publish the privacy page.** The Store asks for one even from programs that collect nothing. It is `privacy.html` (and `es/privacidad.html`) on the site: https://scribeforgeweb.vercel.app/privacy.html once it is pushed.

To try the package on this computer first, turn on the developer mode of Windows (Settings → System → For developers) and run the line that the tool prints at the end (`Add-AppxPackage -Register …`). To take it away again:

```powershell
Get-AppxPackage *ScribeForge* | Remove-AppxPackage
```

The Windows App Certification Kit runs the same checks as the Store. It is optional and needs a PowerShell opened as administrator:

```powershell
& "C:\Program Files (x86)\Windows Kits\10\App Certification Kit\appcert.exe" test -appxpackagepath "<the .msix>" -reportoutputpath "$env:TEMP\scribeforge-cert.xml"
```

## The first submission

In Partner Center, the program → Start your submission. Each page:

- **Pricing and availability.** Free. For a first try, "Make this product available but not discoverable in the Store": only who has the link finds it. Look at its page in the Store, and when it is right, change it to discoverable in the next submission.
- **Properties.** Category: Productivity. Privacy policy: the address above. Website: https://scribeforgeweb.vercel.app. Support contact info takes an address instead of an e-mail: the site works. Tick only the declarations that are true.
- **Age ratings.** The IARC questions. ScribeForge has no violence, no purchases, no contact between users, no sharing of location and no web browsing: the answers are all no.
- **Packages.** The `.msix`. Device family: Desktop.
- **Store listings.** English (United States) and Spanish (Spain), the two languages of the package. Everything to copy is in [store/listing.en.md](store/listing.en.md) and [store/listing.es.md](store/listing.es.md): description, short description, features, captions and search terms. The pictures, 1920×1080, are in `docs/store/en/` and `docs/store/es/`, and the tile icon, 300×300, is `docs/store/icon-300.png`. The description begins by saying that WebView2 is needed: the Store asks that what a program depends on is said first.
- **Submission options.** The package asks for `runFullTrust`, which the Store wants explained under "Restricted capabilities":

  ```
  ScribeForge is a Win32 desktop application packaged as MSIX. runFullTrust is what every packaged desktop application needs to run. It reads and writes only the project files that the user opens or saves.
  ```

  And in "Notes for certification":

  ```
  No account or sign-in is needed, and ScribeForge works without a connection. To try it: open it, choose a template (for example Novel), and write. The copy from the Store does not update itself; the Store updates it. It needs Microsoft Edge WebView2, which Windows 10 and 11 already have.
  ```

Then "Submit to the Store". Certification takes from some hours to a few days, and the reasons come by e-mail if something is refused.

## Each new version

1. Write what is new in `docs/releases/<version>.json`, as for the site.
2. If it goes to the site too, publish it there first, as [releases.md](releases.md) says. Then the program is already built:

   ```bash
   node tools/release.mjs store 0.3.0 --no-build
   ```

   If it only goes to the Store, leave out `--no-build`.
3. In Partner Center, the program → Update. In Packages, take the old package away and put the new one. In each listing, paste what is new in "What's new in this version". Submit.

The Store admits no version that starts with 0 and keeps the fourth number for itself, so the package has one more in the first number: 0.2.0 is 1.2.0.0, 0.3.0 is 1.3.0.0 and 1.0.0 will be 2.0.0.0. The order between them is kept. The program itself, in Help → About ScribeForge, still says 0.2.0.

## What changes in the copy from the Store

`src-tauri/src/updates/store.rs` tells whether the program runs inside a package. If it does:

- It never looks for new versions, even with the key in `updates.json`. Preferences → Updates and Help → Look for New Versions say that the Store keeps it up to date.
- What it writes in the user's folder (preferences, recent projects, local backups) goes to a folder of the package, `%LOCALAPPDATA%\Packages\<name>\LocalCache`. The first time it reads the preferences of the copy from the site, if there was one. Uninstalling it deletes that folder. The projects stay where they were saved, with their `.backups` folders.
- Without WebView2, the program says it in a window, in English or Spanish as Windows is, with the address to install it, instead of closing without a word.

## What is public

- On the page of the program: the publisher display name, the texts and pictures of `docs/store/`, and the addresses of the site, the privacy page and support. If you are a trader in the EU, your contact details too.
- The package carries the program and nothing of this computer: the tool checks, as for the site, that it does not have the name of your user nor its folders.
- Nothing in `docs/store/` is personal: the pictures show *The Bell of Bajamar* and *La campana de Bajamar*, the made-up novel of the site.
