//! New versions: looking for them, fetching them and installing them.
//!
//! Everything that waits for the network runs apart, so the window keeps
//! answering.

use std::sync::atomic::Ordering;

use chrono::{DateTime, Duration, Utc};
use serde::Serialize;
use tauri::ipc::Channel;
use tauri::{AppHandle, State};

use crate::errors::{AppError, AppResult};
use crate::state::AppState;
use crate::updates::install::{self, Kind, When};
use crate::updates::release::{self, Release};
use crate::updates::{current_version, fetch, shelf, store, Source, Updates};

/// It looks once a day; a little less, so that opening the program at the
/// same time every morning counts.
const HOURS_BETWEEN: i64 = 20;

#[derive(Serialize)]
pub struct UpdateStatus {
    /// The version that is running.
    version: String,
    /// False in a copy that has no key to check new versions with.
    enabled: bool,
    /// The Microsoft Store installed this copy, and updates it.
    from_store: bool,
    automatic: bool,
    last_check: Option<DateTime<Utc>>,
    found: Option<VersionDto>,
    /// Fetched and checked: it only has to be installed.
    ready: bool,
    fetching: bool,
    on_exit: bool,
    /// The last installation, until the user has seen how it went.
    tried: Option<TriedDto>,
}

#[derive(Serialize)]
pub struct VersionDto {
    version: String,
    date: String,
    /// In the language of the interface.
    notes: Vec<String>,
    /// Of its installer, in bytes.
    size: u64,
}

#[derive(Serialize)]
pub struct TriedDto {
    release: VersionDto,
    /// This is that version: it was installed.
    done: bool,
}

fn version_dto(release: &Release, language: &str) -> VersionDto {
    let notes = release.notes.get(language).or_else(|| release.notes.get("en"));
    VersionDto {
        version: release.version.clone(),
        date: release.date.clone(),
        notes: notes.cloned().unwrap_or_default(),
        size: Kind::of_this_copy().file_of(release).map_or(0, |f| f.size),
    }
}

fn status_of(state: &AppState, updates: &Updates) -> UpdateStatus {
    let settings = state.settings.read();
    let language = settings.general.language.as_str();
    let enabled = Source::built_in().is_ready();
    let tried = enabled.then(shelf::read_tried).flatten();
    updates.with(|known| UpdateStatus {
        version: current_version().into(),
        enabled,
        from_store: store::is_packaged(),
        automatic: settings.updates.automatic,
        last_check: settings.updates.last_check,
        found: known.found.as_ref().map(|r| version_dto(r, language)),
        ready: known.ready,
        fetching: known.fetching,
        on_exit: known.on_exit,
        tried: tried.map(|r| TriedDto { done: r.version == current_version(), release: version_dto(&r, language) }),
    })
}

#[tauri::command]
pub fn get_update_status(state: State<'_, AppState>, updates: State<'_, Updates>) -> UpdateStatus {
    status_of(&state, &updates)
}

/// Ask the site of ScribeForge which is the last version. Without `by_hand`
/// it only does it when the user lets it and it is time to, and it passes
/// over a version that the user did not want.
#[tauri::command]
pub async fn check_for_updates(state: State<'_, AppState>, updates: State<'_, Updates>, by_hand: bool) -> AppResult<UpdateStatus> {
    let source = Source::built_in();
    let (state, updates) = (state.inner().clone(), updates.inner().clone());
    let (wanted, skipped) = {
        let settings = state.settings.read();
        let since = settings.updates.last_check.map(|t| Utc::now() - t);
        // A date ahead of now comes from a clock that was wrong.
        let time = since.map_or(true, |d| d > Duration::hours(HOURS_BETWEEN) || d < Duration::zero());
        (by_hand || (settings.updates.automatic && time), settings.updates.skipped.clone())
    };
    if !source.is_ready() || !wanted || updates.with(|k| k.fetching) {
        return Ok(status_of(&state, &updates));
    }
    let found = run_apart(move || {
        let envelope = fetch::announcement(&source.address)?;
        let release = release::open(&envelope, &source.keys)?;
        Ok((envelope, release))
    })
    .await?;
    {
        let mut settings = state.settings.write();
        settings.updates.last_check = Some(Utc::now());
        if let Err(e) = settings.save() {
            log::warn!("Could not store when new versions were looked for: {e}");
        }
    }
    let (envelope, release) = found;
    let offered = release::is_newer(&release, current_version())
        && Kind::of_this_copy().file_of(&release).is_some()
        && (by_hand || release.version != skipped);
    updates.with(|known| {
        if !offered {
            // One that was taken back, or not wanted, is not offered either,
            // not even by the next start.
            known.found = None;
            known.ready = false;
            known.on_exit = false;
            shelf::empty();
        } else if known.found.as_ref() != Some(&release) {
            known.found = Some(release);
            known.envelope = envelope;
            known.ready = false;
            known.on_exit = false;
        }
    });
    Ok(status_of(&state, &updates))
}

/// Fetch the installer of the version that was found. `progress` hears how
/// many bytes have come.
#[tauri::command]
pub async fn fetch_update(state: State<'_, AppState>, updates: State<'_, Updates>, progress: Channel<u64>) -> AppResult<UpdateStatus> {
    let (state, updates) = (state.inner().clone(), updates.inner().clone());
    let job = updates.with(|known| {
        if known.ready || known.fetching {
            return None;
        }
        let release = known.found.clone()?;
        known.fetching = true;
        Some((release, known.envelope.clone()))
    });
    let Some((release, envelope)) = job else { return Ok(status_of(&state, &updates)) };
    updates.stop.store(false, Ordering::Relaxed);
    let stop = updates.stop.clone();
    let result = run_apart(move || {
        let kind = Kind::of_this_copy();
        let what = kind.file_of(&release).ok_or_else(|| AppError::Other("the new version has no installer for this copy".into()))?;
        let folder = shelf::folder()?;
        std::fs::create_dir_all(&folder)?;
        let mut told = 0;
        fetch::installer(what, &shelf::installer_path(&folder, &release, kind), &stop, |done| {
            // Not at every piece: some fifty times in all is enough.
            if done - told >= what.size / 50 || done == what.size {
                told = done;
                let _ = progress.send(done);
            }
        })?;
        shelf::keep(&folder, &envelope, &release, kind)
    })
    .await;
    updates.with(|known| {
        known.fetching = false;
        known.ready = result.is_ok();
    });
    result.map(|()| status_of(&state, &updates))
}

#[tauri::command]
pub fn stop_update(updates: State<'_, Updates>) {
    updates.stop.store(true, Ordering::Relaxed);
}

/// Save the project, start the installer and close. ScribeForge opens again
/// when it ends.
#[tauri::command]
pub fn install_update(app: AppHandle, state: State<'_, AppState>, updates: State<'_, Updates>) -> AppResult<()> {
    let release = updates.with(|k| k.ready.then(|| k.found.clone()).flatten());
    let release = release.ok_or_else(|| AppError::Other("there is no new version ready".into()))?;
    if install::others::any() {
        return Err(AppError::Other("ScribeForge is open in another window; close it first".into()));
    }
    state.release_project()?;
    if let Err(e) = install::run(&release, When::Now) {
        updates.with(|k| k.ready = false);
        return Err(e);
    }
    updates.with(|k| k.on_exit = false);
    app.exit(0);
    Ok(())
}

/// Install it when the program closes, or not.
#[tauri::command]
pub fn update_on_exit(state: State<'_, AppState>, updates: State<'_, Updates>, on: bool) -> UpdateStatus {
    updates.with(|k| k.on_exit = on && k.ready);
    status_of(&state, &updates)
}

/// The user does not want the version that was found. The next one will be
/// offered, and this one too if they look for it by hand.
#[tauri::command]
pub fn skip_update(state: State<'_, AppState>, updates: State<'_, Updates>) -> AppResult<UpdateStatus> {
    let version = updates.with(|known| {
        known.ready = false;
        known.on_exit = false;
        known.found.take().map(|r| r.version)
    });
    if let Some(version) = version {
        shelf::empty();
        let mut settings = state.settings.write();
        settings.updates.skipped = version;
        settings.save()?;
    }
    Ok(status_of(&state, &updates))
}

/// The user has seen how the last installation went.
#[tauri::command]
pub fn forget_update(state: State<'_, AppState>, updates: State<'_, Updates>) -> UpdateStatus {
    shelf::forget_tried();
    status_of(&state, &updates)
}

/// As the program closes: install what the user left for this moment.
pub fn install_on_exit(updates: &Updates) {
    let release = updates.with(|k| (k.on_exit && k.ready).then(|| k.found.clone()).flatten());
    let Some(release) = release else { return };
    if install::others::any() {
        log::info!("Another ScribeForge is open: the new version waits");
    } else if let Err(e) = install::run(&release, When::OnExit) {
        log::error!("Could not install the new version: {e}");
    }
}

/// Run something that waits for the network or the disk without stopping
/// the rest.
async fn run_apart<T: Send + 'static>(f: impl FnOnce() -> AppResult<T> + Send + 'static) -> AppResult<T> {
    tauri::async_runtime::spawn_blocking(f).await.map_err(|e| AppError::Other(e.to_string()))?
}
