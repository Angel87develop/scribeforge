//! The signed announcement of a version.
//!
//! ```json
//! { "signed": "{\"version\":\"0.2.0\", …}", "signature": "base64" }
//! ```
//!
//! `signed` is the announcement itself, as text: what is signed is exactly
//! those bytes, so nothing depends on how the JSON is written.

use std::collections::BTreeMap;

use base64::engine::general_purpose::STANDARD;
use base64::Engine;
use ring::signature::{UnparsedPublicKey, ED25519};
use serde::{Deserialize, Serialize};

use crate::errors::{AppError, AppResult};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Envelope {
    pub signed: String,
    pub signature: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct Release {
    pub version: String,
    /// The day it came out, as `2026-12-14`.
    #[serde(default)]
    pub date: String,
    /// What it brings, one sentence each, by interface language.
    #[serde(default)]
    pub notes: BTreeMap<String, Vec<String>>,
    /// The installers, by kind: "nsis" (the .exe) and "msi".
    pub files: BTreeMap<String, Installer>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct Installer {
    pub url: String,
    /// In bytes.
    pub size: u64,
    /// In hexadecimal.
    pub sha256: String,
}

/// Read an announcement, if it is signed with one of `keys`.
pub fn open(envelope: &[u8], keys: &[String]) -> AppResult<Release> {
    let envelope: Envelope = serde_json::from_slice(envelope).map_err(|_| unreadable())?;
    let signature = STANDARD.decode(envelope.signature.trim()).map_err(|_| unsigned())?;
    let signed = envelope.signed.as_bytes();
    let known = keys.iter().filter_map(|key| STANDARD.decode(key.trim()).ok()).any(|key| {
        UnparsedPublicKey::new(&ED25519, key).verify(signed, &signature).is_ok()
    });
    if !known {
        return Err(unsigned());
    }
    let release: Release = serde_json::from_slice(signed).map_err(|_| unreadable())?;
    semver::Version::parse(&release.version).map_err(|_| unreadable())?;
    Ok(release)
}

/// Whether `release` is newer than `current`. An older one, even well signed,
/// is never offered.
pub fn is_newer(release: &Release, current: &str) -> bool {
    match (semver::Version::parse(&release.version), semver::Version::parse(current)) {
        (Ok(theirs), Ok(ours)) => theirs > ours,
        _ => false,
    }
}

fn unreadable() -> AppError {
    AppError::Other("the announcement of the new version cannot be read".into())
}

fn unsigned() -> AppError {
    AppError::Other("the announcement of the new version is not signed by ScribeForge".into())
}
