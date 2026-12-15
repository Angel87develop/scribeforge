//! Fetching files from the site of ScribeForge.

use std::io::{Read, Write};
use std::path::Path;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::OnceLock;
use std::time::Duration;

use sha2::{Digest, Sha256};
use ureq::tls::{Certificate, RootCerts, TlsConfig};
use ureq::Agent;

use super::release::Installer;
use crate::errors::{AppError, AppResult};

/// No announcement is longer than this.
const ANNOUNCEMENT_BYTES: u64 = 256 * 1024;
/// No installer is longer than this.
const INSTALLER_BYTES: u64 = 400 * 1024 * 1024;

/// What an interrupted download reports: the user knows it already.
pub const STOPPED: &str = "the download was stopped";

/// The certificates that Windows trusts, so that it also works behind an
/// antivirus or an office network that looks into the connections; without
/// them, the ones that come with the program.
fn roots() -> RootCerts {
    static ROOTS: OnceLock<RootCerts> = OnceLock::new();
    ROOTS
        .get_or_init(|| {
            let found = rustls_native_certs::load_native_certs();
            if found.certs.is_empty() {
                return RootCerts::WebPki;
            }
            let certs: Vec<Certificate<'static>> = found.certs.iter().map(|c| Certificate::from_der(c.as_ref()).to_owned()).collect();
            RootCerts::new_with_certs(&certs)
        })
        .clone()
}

fn agent() -> Agent {
    Agent::config_builder()
        .tls_config(TlsConfig::builder().root_certs(roots()).build())
        // The least a server needs to be told.
        .user_agent("ScribeForge")
        .max_redirects(3)
        .timeout_connect(Some(Duration::from_secs(15)))
        .timeout_recv_response(Some(Duration::from_secs(20)))
        .build()
        .new_agent()
}

fn failed(e: ureq::Error) -> AppError {
    log::warn!("Could not reach the site of ScribeForge: {e}");
    AppError::Other(match e {
        ureq::Error::StatusCode(404) => "no version has been announced yet".into(),
        _ => "the site of ScribeForge cannot be reached".into(),
    })
}

/// Only safe addresses, except for trying things on this computer.
fn check_address(address: &str) -> AppResult<()> {
    let local = cfg!(debug_assertions) && address.starts_with("http://127.0.0.1:");
    if address.starts_with("https://") || local {
        Ok(())
    } else {
        Err(AppError::Other("the address of the new version is not safe".into()))
    }
}

/// The announcement of the last version, not checked yet.
pub fn announcement(address: &str) -> AppResult<Vec<u8>> {
    check_address(address)?;
    let mut answer = agent().get(address).header("Cache-Control", "no-cache").call().map_err(failed)?;
    answer.body_mut().with_config().limit(ANNOUNCEMENT_BYTES).read_to_vec().map_err(failed)
}

/// Fetch an installer into `to`. It is written under another name until its
/// length and its SHA-256 are the announced ones, so `to` is always whole.
pub fn installer(what: &Installer, to: &Path, stop: &AtomicBool, mut progress: impl FnMut(u64)) -> AppResult<()> {
    check_address(&what.url)?;
    if what.size == 0 || what.size > INSTALLER_BYTES {
        return Err(damaged());
    }
    let part = to.with_extension("part");
    let result = (|| {
        let mut answer = agent().get(&what.url).call().map_err(failed)?;
        // One byte more than it should have, to notice when it is longer.
        let mut body = answer.body_mut().with_config().limit(what.size + 1).reader();
        let mut file = std::fs::File::create(&part)?;
        let mut hash = Sha256::new();
        let mut done = 0u64;
        let mut piece = vec![0u8; 64 * 1024];
        loop {
            if stop.load(Ordering::Relaxed) {
                return Err(AppError::Other(STOPPED.into()));
            }
            let n = body.read(&mut piece).map_err(|e| {
                log::warn!("The download of the new version was cut: {e}");
                AppError::Other("the download was cut; try again later".into())
            })?;
            if n == 0 {
                break;
            }
            done += n as u64;
            if done > what.size {
                return Err(damaged());
            }
            file.write_all(&piece[..n])?;
            hash.update(&piece[..n]);
            progress(done);
        }
        file.sync_all()?;
        if done != what.size || !hex::encode(hash.finalize()).eq_ignore_ascii_case(&what.sha256) {
            return Err(damaged());
        }
        Ok(())
    })();
    match result {
        Ok(()) => std::fs::rename(&part, to).map_err(AppError::from),
        Err(e) => {
            let _ = std::fs::remove_file(&part);
            Err(e)
        }
    }
}

/// Whether the file is the announced one, byte by byte.
pub fn is_whole(what: &Installer, file: &Path) -> bool {
    let Ok(meta) = std::fs::metadata(file) else { return false };
    if meta.len() != what.size {
        return false;
    }
    let Ok(mut file) = std::fs::File::open(file) else { return false };
    let mut hash = Sha256::new();
    std::io::copy(&mut file, &mut hash).is_ok() && hex::encode(hash.finalize()).eq_ignore_ascii_case(&what.sha256)
}

fn damaged() -> AppError {
    AppError::Other("the new version arrived damaged and was thrown away".into())
}
