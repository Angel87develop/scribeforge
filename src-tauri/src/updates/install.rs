//! Running the installer of a new version.
//!
//! ScribeForge is installed by an .exe, for one user and without asking for
//! permissions, or by an .msi, for the whole computer. Each copy goes on with
//! the kind it came from; Tauri writes which one it is in the program.

use std::path::Path;
use std::process::Command;

use tauri::utils::config::BundleType;

use super::release::{Installer, Release};
use super::{fetch, shelf};
use crate::errors::{AppError, AppResult};

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Kind {
    Exe,
    Msi,
}

impl Kind {
    pub fn of_this_copy() -> Self {
        match tauri::utils::platform::bundle_type() {
            Some(BundleType::Msi) => Kind::Msi,
            _ => Kind::Exe,
        }
    }

    pub fn extension(self) -> &'static str {
        match self {
            Kind::Exe => "exe",
            Kind::Msi => "msi",
        }
    }

    /// The installer of this kind that the announcement offers.
    pub fn file_of(self, release: &Release) -> Option<&Installer> {
        release.files.get(match self {
            Kind::Exe => "nsis",
            Kind::Msi => "msi",
        })
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum When {
    /// With a small progress bar; ScribeForge opens again at the end.
    Now,
    /// As the program closes: nothing is shown and it stays closed.
    OnExit,
}

/// The program to run and what it is told.
pub fn command_of(kind: Kind, file: &Path, when: When) -> (String, Vec<String>) {
    let file = file.to_string_lossy().into_owned();
    let words = |list: &[&str]| list.iter().map(|w| w.to_string()).collect::<Vec<_>>();
    match (kind, when) {
        (Kind::Exe, When::Now) => (file, words(&["/P", "/R", "/UPDATE"])),
        (Kind::Exe, When::OnExit) => (file, words(&["/S", "/UPDATE"])),
        (Kind::Msi, When::Now) => ("msiexec.exe".into(), words(&["/i", &file, "/passive", "/norestart", "AUTOLAUNCHAPP=True"])),
        (Kind::Msi, When::OnExit) => ("msiexec.exe".into(), words(&["/i", &file, "/passive", "/norestart"])),
    }
}

/// Start the installer. The program has to close right after.
pub fn run(release: &Release, when: When) -> AppResult<()> {
    let kind = Kind::of_this_copy();
    let folder = shelf::folder()?;
    let file = shelf::installer_path(&folder, release, kind);
    // Looked at once more: it may have been there for days.
    if !kind.file_of(release).is_some_and(|what| fetch::is_whole(what, &file)) {
        shelf::clean(&folder, None);
        return Err(AppError::Other("the new version is not there any more; look for it again".into()));
    }
    shelf::write_tried(&folder, release)?;
    let (program, args) = command_of(kind, &file, when);
    log::info!("Installing version {}", release.version);
    match Command::new(program).args(args).spawn() {
        Ok(_) => Ok(()),
        Err(e) => {
            shelf::forget_tried();
            Err(e.into())
        }
    }
}

/// The other ScribeForge windows that are open. The installer would close
/// them without asking, with whatever they had to save.
pub mod others {
    use std::fs::File;
    use std::sync::OnceLock;

    use crate::updates::shelf;

    static OURS: OnceLock<Option<File>> = OnceLock::new();

    fn folder() -> Option<std::path::PathBuf> {
        Some(shelf::folder().ok()?.join("open"))
    }

    fn name() -> String {
        format!("{}.lock", std::process::id())
    }

    /// Say that this one is open: a file that only goes away with it. If it
    /// ends badly, Windows closes the file all the same.
    pub fn say_open() {
        OURS.get_or_init(|| {
            let folder = folder()?;
            std::fs::create_dir_all(&folder).ok()?;
            let mut options = std::fs::OpenOptions::new();
            options.write(true).create(true);
            #[cfg(windows)]
            std::os::windows::fs::OpenOptionsExt::share_mode(&mut options, 0);
            options.open(folder.join(name())).ok()
        });
    }

    /// Whether there is another one: its file cannot be removed.
    pub fn any() -> bool {
        let Some(folder) = folder() else { return false };
        let mut found = false;
        for entry in std::fs::read_dir(folder).into_iter().flatten().flatten() {
            if entry.file_name().to_string_lossy() != name() && std::fs::remove_file(entry.path()).is_err() {
                found = true;
            }
        }
        found
    }
}
