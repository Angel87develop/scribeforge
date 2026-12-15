//! New versions of ScribeForge.
//!
//! The site of ScribeForge holds one small signed file that says which is the
//! last version, what it brings and where its installers are. This module
//! reads it (`release.rs`), fetches the installer (`fetch.rs`), keeps it until
//! it is used (`shelf.rs`) and runs it (`install.rs`).
//!
//! Nothing is trusted because of where it came from: the file must be signed
//! with one of the keys built into the program, and the installer must have
//! the length and the SHA-256 that the signed file gives. The request carries
//! nothing about the user, the computer or the projects.
//!
//! The copy of the Microsoft Store does none of this: see `store.rs`.

pub mod fetch;
pub mod install;
pub mod release;
pub mod shelf;
pub mod store;

use std::sync::atomic::AtomicBool;
use std::sync::Arc;

use parking_lot::Mutex;
use serde::Deserialize;

use release::Release;

/// Where new versions are announced and which keys may announce them. Built
/// in from `updates.json`, where `tools/release.mjs` writes the public key.
#[derive(Debug, Clone, Deserialize)]
pub struct Source {
    pub address: String,
    /// Ed25519 public keys, in base64. With none, the program never looks for
    /// new versions.
    pub keys: Vec<String>,
}

impl Source {
    pub fn built_in() -> Self {
        if store::is_packaged() {
            return Self { address: String::new(), keys: Vec::new() };
        }
        // While developing, another address and key can be tried.
        #[cfg(debug_assertions)]
        if let (Ok(address), Ok(key)) = (std::env::var("SCRIBEFORGE_UPDATES"), std::env::var("SCRIBEFORGE_UPDATES_KEY")) {
            return Self { address, keys: vec![key] };
        }
        serde_json::from_str(include_str!("../../updates.json")).expect("updates.json is not right")
    }

    pub fn is_ready(&self) -> bool {
        !self.address.is_empty() && !self.keys.is_empty()
    }
}

/// The version that is running.
pub fn current_version() -> &'static str {
    env!("CARGO_PKG_VERSION")
}

/// What is known about new versions while the program is open.
#[derive(Clone, Default)]
pub struct Updates {
    inner: Arc<Mutex<Known>>,
    /// Raised to stop the download under way.
    pub stop: Arc<AtomicBool>,
}

#[derive(Default)]
pub struct Known {
    /// A version newer than this one.
    pub found: Option<Release>,
    /// The signed announcement it came in.
    pub envelope: Vec<u8>,
    /// Its installer, fetched and checked.
    pub ready: bool,
    pub fetching: bool,
    /// The user wants it installed when the program closes.
    pub on_exit: bool,
}

impl Updates {
    /// Starts with what an earlier session left fetched.
    pub fn init() -> Self {
        let updates = Self::default();
        let source = Source::built_in();
        // What is on the shelf may be of another copy that does use it.
        if !source.is_ready() {
            return updates;
        }
        if let Some(release) = shelf::left_ready(&source, current_version()) {
            let mut known = updates.inner.lock();
            known.found = Some(release);
            known.ready = true;
        }
        updates
    }

    pub fn with<T>(&self, f: impl FnOnce(&mut Known) -> T) -> T {
        f(&mut self.inner.lock())
    }
}
