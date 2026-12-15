//! Where a fetched version waits, on this computer only, until it is
//! installed: `%LOCALAPPDATA%\com.scribeforge.app\updates\`.
//!
//! - `release.json`: its signed announcement, checked again on every start.
//! - `ScribeForge-0.2.0-setup.exe` (or `.msi`): its installer.
//! - `tried.json`: written just before installing, so that the next start
//!   knows whether it worked.

use std::path::{Path, PathBuf};

use super::install::Kind;
use super::release::{self, Release};
use super::{fetch, Source};
use crate::errors::{AppError, AppResult};
use crate::settings::Settings;

pub fn folder() -> AppResult<PathBuf> {
    let settings = Settings::config_file_path()?;
    let ours = settings.parent().and_then(Path::file_name).ok_or_else(|| AppError::Other("no settings folder".into()))?;
    let base = dirs::data_local_dir().ok_or_else(|| AppError::Other("no local data directory available".into()))?;
    Ok(base.join(ours).join("updates"))
}

/// Where the installer of a version is, or will be.
pub fn installer_path(folder: &Path, release: &Release, kind: Kind) -> PathBuf {
    // The version was read as a version, so it is safe in a file name.
    folder.join(format!("ScribeForge-{}-setup.{}", release.version, kind.extension()))
}

/// Keep the announcement beside its installer, and remove older ones.
pub fn keep(folder: &Path, envelope: &[u8], release: &Release, kind: Kind) -> AppResult<()> {
    std::fs::write(folder.join("release.json"), envelope)?;
    clean(folder, Some(&installer_path(folder, release, kind)));
    Ok(())
}

/// Remove every installer but `except`. What cannot be removed now (it may
/// be still running) goes the next time.
pub fn clean(folder: &Path, except: Option<&Path>) {
    for entry in std::fs::read_dir(folder).into_iter().flatten().flatten() {
        let path = entry.path();
        let ours = path.extension().is_some_and(|e| e == "exe" || e == "msi" || e == "part");
        if ours && Some(path.as_path()) != except {
            let _ = std::fs::remove_file(path);
        }
    }
}

/// The version that an earlier session left ready to install.
pub fn left_ready(source: &Source, current: &str) -> Option<Release> {
    let folder = folder().ok()?;
    let found = ready_in(&folder, source, current, Kind::of_this_copy());
    if found.is_none() {
        empty();
    }
    found
}

/// Throw away whatever was fetched.
pub fn empty() {
    if let Ok(folder) = folder() {
        clean(&folder, None);
        let _ = std::fs::remove_file(folder.join("release.json"));
    }
}

pub fn ready_in(folder: &Path, source: &Source, current: &str, kind: Kind) -> Option<Release> {
    let envelope = std::fs::read(folder.join("release.json")).ok()?;
    let release = release::open(&envelope, &source.keys).ok()?;
    let whole = fetch::is_whole(kind.file_of(&release)?, &installer_path(folder, &release, kind));
    (whole && release::is_newer(&release, current)).then_some(release)
}

/// Write down the version that is about to be installed.
pub fn write_tried(folder: &Path, release: &Release) -> AppResult<()> {
    std::fs::write(folder.join("tried.json"), serde_json::to_vec(release)?)?;
    Ok(())
}

/// The last version that this copy tried to install.
pub fn read_tried() -> Option<Release> {
    let bytes = std::fs::read(folder().ok()?.join("tried.json")).ok()?;
    serde_json::from_slice(&bytes).ok()
}

pub fn forget_tried() {
    if let Ok(folder) = folder() {
        let _ = std::fs::remove_file(folder.join("tried.json"));
    }
}
